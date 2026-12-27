import { CONTACT_TERMINAL_TEXT } from "@/lib/contact";
import { readPartialAnswer, trimConversation } from "@/lib/assistant-conversation";
import {
  ASSISTANT_CONTEXT_WINDOW,
  ASSISTANT_DOWNLOAD_GB,
  ASSISTANT_MAX_TOKENS,
  ASSISTANT_MODEL_ID,
  ASSISTANT_MODEL_ID_WITHOUT_F16,
  buildActionSystemPrompt,
  buildAssistantRequest,
  parseActionResponse,
  type ActionResponse,
} from "@/lib/eval-config";
import {
  createWebLlmEngine,
  isModelDownloaded,
  type ChatMessage,
  type InitProgress,
  type WebLlmEngine,
} from "@/lib/webllm-worker-client";

export type AssistantTerminalApi = {
  focus: () => void;
  onData: (callback: (data: string) => void) => { dispose: () => void };
  write: (data: string, callback?: () => void) => void;
  writeln: (data: string, callback?: () => void) => void;
};

type RecruiterAssistantSessionOptions = {
  cvMarkdown: string;
  /** Answer from a plain CV search, without the model or its download. */
  searchOnly?: boolean;
  term: AssistantTerminalApi;
};

/** What starting the assistant means for this visitor. */
export type AssistantAvailability = "downloaded" | "needs-download" | "search-only";

const GREETING =
  "Ask me about Eugene's work. I am a small AI model running in this browser tab, so I can be slow and sometimes wrong: the CV has the facts.";
const SEARCH_GREETING =
  "Ask about Eugene's work and I will show the matching parts of the CV. This is a plain search, not an AI model.";
const DOWNLOADED_MODEL_STORAGE_KEY = "cv-assistant-model";
const PROGRESS_BAR_WIDTH = 10;
const MAX_SEARCH_RESULTS = 3;

export const DEMO_TITLE = "In-browser AI demo";
export const DEMO_NOTICE = [
  "This is a small AI model running entirely in your browser tab, with no server behind it. Your questions stay on this device.",
  "It is a tech demo, not a full-size assistant: answers take a few seconds and can be wrong. For the facts, read the CV.",
];
export const DEMO_DOWNLOAD_NOTICE = `It needs a one-time ${ASSISTANT_DOWNLOAD_GB} GB download, so Wi-Fi is best. Your browser keeps it for your next visit.`;

// The CV averages over four characters per token, so this leaves a margin for denser text.
const MAX_CONVERSATION_CHARS = (ASSISTANT_CONTEXT_WINDOW - ASSISTANT_MAX_TOKENS) * 3.5;
const ASSISTANT_PREFIX = "\x1b[36massistant>\x1b[0m ";
const UNSUPPORTED_ANSWER = "I do not see a directly supported answer in Eugene's CV.";
const MIN_WEBLLM_STORAGE_BUFFERS_PER_SHADER_STAGE = 10;

export function startRecruiterAssistantSession({
  cvMarkdown,
  searchOnly = false,
  term,
}: RecruiterAssistantSessionOptions) {
  let disposed = false;
  let dataSubscription: { dispose: () => void } | undefined;
  let inputBuffer = "";
  let busy = false;
  let enginePromise: Promise<WebLlmEngine | null> | undefined;
  let engineStatus: "fallback" | "idle" | "loading" | "ready" = "idle";
  let conversationReady = false;
  let progressLine = "";
  let messages: Array<ChatMessage> = [
    {
      role: "system",
      content: buildActionSystemPrompt(cvMarkdown),
    },
    toAssistantMessage({ kind: "answer", answer: GREETING }),
  ];

  term.focus();
  const isLoadingEngine = startEngineLoad();

  if (!isLoadingEngine) {
    markConversationReady(term);
  }

  dataSubscription = term.onData((data) => {
    void handleInputData(data);
  });

  async function handleInputData(data: string) {
    if (!conversationReady || busy) {
      return;
    }

    for (const char of data) {
      if (char === "\r") {
        const userText = inputBuffer.trim();
        inputBuffer = "";
        term.write("\r\n");

        if (userText.length === 0) {
          prompt(term);
          continue;
        }

        busy = true;
        try {
          await respondToUser(term, userText);
        } finally {
          busy = false;
          prompt(term);
        }
        continue;
      }

      if (char === "\u0003") {
        inputBuffer = "";
        term.write("^C\r\n");
        prompt(term);
        continue;
      }

      if (char === "\u007F") {
        if (inputBuffer.length > 0) {
          inputBuffer = inputBuffer.slice(0, -1);
          term.write("\b \b");
        }
        continue;
      }

      if (isPrintable(char)) {
        inputBuffer += char;
        term.write(char);
      }
    }
  }

  function startEngineLoad() {
    if (searchOnly || !shouldLoadWebLlm()) {
      engineStatus = "fallback";
      return false;
    }

    if (!hasWebGpu()) {
      engineStatus = "fallback";
      writeStatus("WebGPU is not available here, so the AI model cannot run.");
      return false;
    }

    engineStatus = "loading";
    enginePromise = loadCompatibleWebLlm(({ progress = 0, text = "" }) => {
      writeProgress(
        text.startsWith("Fetching param cache")
          ? formatDownloadProgress(progress)
          : "Starting the model...",
      );
    })
      .then((engine) => {
        rememberDownloadedModel(engine.modelId);
        if (disposed) {
          return engine;
        }

        engineStatus = "ready";
        writeStatus("The model is ready.");
        markConversationReady(term);
        return engine;
      })
      .catch((error: unknown) => {
        if (disposed) {
          return null;
        }

        engineStatus = "fallback";
        writeStatus(`The AI model could not start: ${getErrorMessage(error)}`);
        markConversationReady(term);
        return null;
      });
    return true;
  }

  function writeStatus(message: string) {
    if (disposed) {
      return;
    }

    if (progressLine) {
      term.write("\r\n");
      progressLine = "";
    }
    writeSystem(term, message);
  }

  /** Rewrites a single line in place while the model downloads and starts. */
  function writeProgress(message: string) {
    if (disposed || conversationReady || message === progressLine) {
      return;
    }

    term.write(`\r\x1b[2K${formatTerminalSystemMessage(message)}`);
    progressLine = message;
  }

  function markConversationReady(term: AssistantTerminalApi) {
    if (conversationReady) {
      return;
    }

    conversationReady = true;
    term.writeln("");
    writeAssistant(term, engineStatus === "fallback" ? SEARCH_GREETING : GREETING);
    prompt(term);
  }

  async function respondToUser(term: AssistantTerminalApi, userText: string) {
    messages.push({
      role: "user",
      content: userText,
    });

    if (isEmailToolRequest(userText)) {
      await sendContactDetails(term);
      return;
    }

    const engine = await getEngine();
    if (!engine) {
      answerFromCvSearch(term, userText);
      return;
    }

    writeSystem(term, "Thinking locally in this browser...");
    const answerStream = createAnswerStream(term);
    let raw: string;

    try {
      raw = await generateReply(engine, answerStream.update);
    } catch (error) {
      answerStream.end();
      writeSystem(term, `The local model could not answer: ${getErrorMessage(error)}`);
      answerFromCvSearch(term, userText);
      return;
    }

    // A reply cut off by the length limit is not valid JSON, but its text is still useful.
    const partialAnswer = readPartialAnswer(raw);
    const action =
      parseActionResponse(raw) ??
      (partialAnswer ? { kind: "answer" as const, answer: `${partialAnswer}...` } : null);

    if (!action) {
      writeSystem(term, "I could not read the local model's reply, so I searched the CV instead.");
      answerFromCvSearch(term, userText);
      return;
    }

    if (action.kind === "contact") {
      answerStream.end();
      await sendContactDetails(term);
      return;
    }

    const answer = action.answer.trim() ? action.answer : UNSUPPORTED_ANSWER;
    answerStream.update(answer);
    answerStream.end();
    messages.push(toAssistantMessage({ kind: "answer", answer }));
  }

  async function generateReply(engine: WebLlmEngine, onAnswer: (answer: string) => void) {
    const generate = async () => {
      let raw = "";
      const response = await engine.chat.completions.create(
        buildAssistantRequest(engine.modelId, messages),
        (delta) => {
          raw += delta;
          onAnswer(readPartialAnswer(raw));
        },
      );

      return response.choices.at(0)?.message?.content?.trim() ?? "";
    };

    messages = trimConversation(messages, MAX_CONVERSATION_CHARS);

    try {
      return await generate();
    } catch (error) {
      // Text with many tokens per character can still overflow: retry with the question alone.
      if (!/context window/i.test(getErrorMessage(error)) || messages.length <= 2) {
        throw error;
      }

      messages = [...messages.slice(0, 1), ...messages.slice(-1)];
      return generate();
    }
  }

  async function sendContactDetails(term: AssistantTerminalApi) {
    writeSystem(term, await runSendEmailTool());
    messages.push(toAssistantMessage({ kind: "contact", answer: "" }));
  }

  function answerFromCvSearch(term: AssistantTerminalApi, userText: string) {
    const answer = buildFallbackAnswer(userText, cvMarkdown);
    writeAssistant(term, answer);
    messages.push(toAssistantMessage({ kind: "answer", answer }));
  }

  /** Prints an answer as it grows; `update` takes the full text so far. */
  function createAnswerStream(term: AssistantTerminalApi) {
    let written = "";

    return {
      end() {
        if (written && !disposed) {
          term.writeln("");
        }
        written = "";
      },
      update(answer: string) {
        const text = formatForTerminal(answer);
        if (disposed || !text.startsWith(written) || text === written) {
          return;
        }

        term.write(`${written ? "" : ASSISTANT_PREFIX}${text.slice(written.length)}`);
        written = text;
      },
    };
  }

  async function getEngine() {
    if (engineStatus === "fallback") {
      return null;
    }

    if (enginePromise) {
      return enginePromise;
    }

    startEngineLoad();
    return enginePromise ?? null;
  }

  return {
    dispose() {
      disposed = true;
      void enginePromise?.then(async (engine) => {
        await engine?.unload().catch(() => undefined);
        engine?.terminate();
      });
      dataSubscription?.dispose();
    },
  };
}

function toAssistantMessage(action: ActionResponse): ChatMessage {
  return {
    role: "assistant",
    content: JSON.stringify(action),
  };
}

export async function runSendEmailTool() {
  return CONTACT_TERMINAL_TEXT;
}

export async function getAssistantAvailability(): Promise<AssistantAvailability> {
  if (!shouldLoadWebLlm() || !hasWebGpu()) {
    return "search-only";
  }

  const compatibility = await getWebLlmGpuCompatibility();
  if (compatibility.status !== "compatible") {
    return "search-only";
  }

  const modelId = selectModelId(compatibility.supportsF16);
  // The full check loads the AI runtime, so only do it for visitors who had the model before.
  const wasDownloaded = readDownloadedModelId() === modelId;

  return wasDownloaded && (await isModelDownloaded(modelId)) ? "downloaded" : "needs-download";
}

function selectModelId(supportsF16: boolean) {
  return supportsF16 ? ASSISTANT_MODEL_ID : ASSISTANT_MODEL_ID_WITHOUT_F16;
}

function readDownloadedModelId() {
  try {
    return window.localStorage.getItem(DOWNLOADED_MODEL_STORAGE_KEY);
  } catch {
    return null;
  }
}

function rememberDownloadedModel(modelId: string) {
  try {
    window.localStorage.setItem(DOWNLOADED_MODEL_STORAGE_KEY, modelId);
  } catch {
    // Without storage the visitor is simply asked again next time.
  }
}

/** Kept under 37 characters so it stays on one row, even on phones. */
function formatDownloadProgress(progress: number) {
  const filled = Math.round(progress * PROGRESS_BAR_WIDTH);
  const bar = "#".repeat(filled).padEnd(PROGRESS_BAR_WIDTH, ".");
  const downloaded = (progress * ASSISTANT_DOWNLOAD_GB).toFixed(1);

  return `[${bar}] ${Math.round(progress * 100)}% ${downloaded}/${ASSISTANT_DOWNLOAD_GB} GB`;
}

async function loadCompatibleWebLlm(onProgress: (progress: InitProgress) => void) {
  const compatibility = await getWebLlmGpuCompatibility();

  if (compatibility.status === "missing-adapter") {
    throw new Error("WebGPU adapter is not available here.");
  }

  if (compatibility.status === "insufficient-storage-buffers") {
    throw new Error(
      `This browser's WebGPU adapter exposes ${compatibility.limit} storage buffers per shader stage, but the WebLLM runtime needs ${MIN_WEBLLM_STORAGE_BUFFERS_PER_SHADER_STAGE}.`,
    );
  }

  return createWebLlmEngine({
    contextWindowSize: ASSISTANT_CONTEXT_WINDOW,
    modelId: selectModelId(compatibility.supportsF16),
    onProgress,
  });
}

function shouldLoadWebLlm() {
  if (import.meta.env.SSR) {
    return false;
  }

  const params = new URLSearchParams(window.location.search);
  return !params.has("noai");
}

function hasWebGpu() {
  return Boolean((navigator as Navigator & { gpu?: unknown }).gpu);
}

async function getWebLlmGpuCompatibility() {
  const adapter = await navigator.gpu.requestAdapter();

  if (!adapter) {
    return {
      status: "missing-adapter" as const,
    };
  }

  if (
    adapter.limits.maxStorageBuffersPerShaderStage < MIN_WEBLLM_STORAGE_BUFFERS_PER_SHADER_STAGE
  ) {
    return {
      limit: adapter.limits.maxStorageBuffersPerShaderStage,
      status: "insufficient-storage-buffers" as const,
    };
  }

  return {
    status: "compatible" as const,
    supportsF16: adapter.features.has("shader-f16"),
  };
}

function isEmailToolRequest(text: string) {
  const normalized = text
    .trim()
    .toLowerCase()
    .replace(/[?!.,:;]+/g, " ")
    .replace(/\s+/g, " ");

  if (["/email", "email", "send email", "contact"].includes(normalized)) {
    return true;
  }

  const asksContact =
    /\b(contact|email|message|reach|follow up|get in touch)\b/.test(normalized) ||
    /\bhow can i (contact|email|message|reach)\b/.test(normalized);
  const targetsEugene = /\b(eugene|mirotin|him)\b/.test(normalized);

  return asksContact && targetsEugene;
}

/** Picks the CV lines that share the most words with the question, in CV order. */
function buildFallbackAnswer(userText: string, cvMarkdown: string) {
  const queryTokens = tokenize(userText);
  let heading = "";
  const lines = cvMarkdown.split("\n").flatMap((line, index) => {
    const text = line
      .replace(/^[-#\s]+/, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replaceAll("*", "")
      .trim();

    if (/^#|^\*\*[^*]+\*\*$/.test(line.trim())) {
      heading = text;
      return [];
    }

    const score = Array.from(tokenize(text)).filter((token) => queryTokens.has(token)).length;
    return score > 0 ? [{ heading, index, score, text }] : [];
  });
  const matches = lines
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, MAX_SEARCH_RESULTS)
    .sort((left, right) => left.index - right.index);

  if (matches.length === 0) {
    return "Nothing in the CV matches that. Try a technology, company, or role, such as Temporal or Speechify.";
  }

  return ["From the CV:", ...matches.map((match) => `- ${match.heading}: ${match.text}`)].join(
    "\n",
  );
}

const SEARCH_STOP_WORDS = new Set(
  "about and any are can did does eugene for from has have his how mirotin the their them they was what when where which who why with worked you".split(
    " ",
  ),
);

function tokenize(value: string) {
  return new Set(
    value
      .toLowerCase()
      .replace(/[^a-z0-9+#/.-]+/g, " ")
      .split(/\s+/)
      .map((token) => token.replace(/^[./-]+|[./-]+$/g, ""))
      .filter((token) => token.length > 2 && !SEARCH_STOP_WORDS.has(token)),
  );
}

function writeAssistant(term: AssistantTerminalApi, text: string) {
  term.writeln(`${ASSISTANT_PREFIX}${formatForTerminal(text)}`);
}

function writeSystem(term: AssistantTerminalApi, text: string) {
  term.writeln(formatTerminalSystemMessage(text));
}

export function formatTerminalSystemMessage(text: string) {
  return `\x1b[33msystem>\x1b[0m ${formatForTerminal(text)}`;
}

function prompt(term: AssistantTerminalApi) {
  term.write("\r\n\x1b[32mrecruiter>\x1b[0m ");
}

function formatForTerminal(text: string) {
  return stripControlCharacters(stripAnsiControlSequences(text)).replace(/\n/g, "\r\n");
}

function isPrintable(char: string) {
  const code = char.charCodeAt(0);
  return code >= 0x20 && code !== 0x7f;
}

function stripAnsiControlSequences(text: string) {
  let clean = "";
  let inEscape = false;

  for (const char of text) {
    if (!inEscape && char === "\u001B") {
      inEscape = true;
      continue;
    }

    if (inEscape) {
      const code = char.charCodeAt(0);
      if (code >= 0x40 && code <= 0x7e) {
        inEscape = false;
      }
      continue;
    }

    clean += char;
  }

  return clean;
}

function stripControlCharacters(text: string) {
  let clean = "";

  for (const char of text) {
    const code = char.charCodeAt(0);
    if (char === "\n" || char === "\t" || (code >= 0x20 && code !== 0x7f)) {
      clean += char;
    }
  }

  return clean;
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
