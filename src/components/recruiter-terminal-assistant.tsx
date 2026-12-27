import { CONTACT_TERMINAL_TEXT } from "@/lib/contact";
import { readPartialAnswer, trimConversation } from "@/lib/assistant-conversation";
import {
  ASSISTANT_CONTEXT_WINDOW,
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
  term: AssistantTerminalApi;
};

const GREETING =
  "I am the personal assistant for Eugene Mirotin, a Staff Software Engineer based in Tallinn who builds autonomous AI agents. I can answer recruiter questions from Eugene's CV and provide Eugene's contact details when it is time to follow up.";

// The CV averages over four characters per token, so this leaves a margin for denser text.
const MAX_CONVERSATION_CHARS = (ASSISTANT_CONTEXT_WINDOW - ASSISTANT_MAX_TOKENS) * 3.5;
const ASSISTANT_PREFIX = "\x1b[36massistant>\x1b[0m ";
const UNSUPPORTED_ANSWER = "I do not see a directly supported answer in Eugene's CV.";
const MIN_WEBLLM_STORAGE_BUFFERS_PER_SHADER_STAGE = 10;

export function startRecruiterAssistantSession({
  cvMarkdown,
  term,
}: RecruiterAssistantSessionOptions) {
  let disposed = false;
  let dataSubscription: { dispose: () => void } | undefined;
  let inputBuffer = "";
  let busy = false;
  let enginePromise: Promise<WebLlmEngine | null> | undefined;
  let engineStatus: "fallback" | "idle" | "loading" | "ready" = "idle";
  let conversationReady = false;
  let lastProgressPercent = -1;
  let renderedLoadingMessageCount = 0;
  const loadingMessages: Array<string> = [];
  let messages: Array<ChatMessage> = [
    {
      role: "system",
      content: buildActionSystemPrompt(cvMarkdown),
    },
    toAssistantMessage({ kind: "answer", answer: GREETING }),
  ];

  term.focus();
  writeBanner(term);
  const isLoadingEngine = startEngineLoad();
  renderLoadingMessages(term);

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
    if (!shouldLoadWebLlm()) {
      engineStatus = "fallback";
      queueLoadingMessage("Local model loading skipped; using CV search fallback.");
      return false;
    }

    if (!hasWebGpu()) {
      engineStatus = "fallback";
      queueLoadingMessage(
        "WebGPU is not available here, so I will answer from the CV search fallback.",
      );
      return false;
    }

    engineStatus = "loading";
    queueLoadingMessage("Checking local WebGPU support...");
    enginePromise = loadCompatibleWebLlm((progress) => {
      const percent =
        typeof progress.progress === "number" ? Math.round(progress.progress * 100) : -1;

      if (percent >= 0 && percent !== lastProgressPercent) {
        lastProgressPercent = percent;
        if (percent % 10 === 0 || percent >= 98) {
          queueLoadingMessage(`Loading local model: ${percent}%`);
        }
        return;
      }

      if (progress.text) {
        queueLoadingMessage(progress.text);
      }
    })
      .then((engine) => {
        if (disposed) {
          return engine;
        }

        engineStatus = "ready";
        queueLoadingMessage("Local in-browser model is ready.");
        markConversationReady(term);
        return engine;
      })
      .catch((error: unknown) => {
        if (disposed) {
          return null;
        }

        engineStatus = "fallback";
        queueLoadingMessage(`Local model failed to initialize: ${getErrorMessage(error)}`);
        queueLoadingMessage("Continuing with CV search fallback.");
        markConversationReady(term);
        return null;
      });
    return true;
  }

  function queueLoadingMessage(message: string) {
    if (disposed) {
      return;
    }

    if (loadingMessages.at(-1) === message) {
      return;
    }

    loadingMessages.push(message);
    if (!conversationReady) {
      writeSystem(term, message);
      renderedLoadingMessageCount = loadingMessages.length;
    }
  }

  function renderLoadingMessages(term: AssistantTerminalApi) {
    for (const message of loadingMessages.slice(renderedLoadingMessageCount)) {
      writeSystem(term, message);
    }
    renderedLoadingMessageCount = loadingMessages.length;
  }

  function markConversationReady(term: AssistantTerminalApi) {
    if (conversationReady) {
      return;
    }

    renderLoadingMessages(term);
    conversationReady = true;
    writeAssistant(term, GREETING);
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
    modelId: compatibility.supportsF16 ? ASSISTANT_MODEL_ID : ASSISTANT_MODEL_ID_WITHOUT_F16,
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

function buildFallbackAnswer(userText: string, cvMarkdown: string) {
  const sections = cvMarkdown
    .split(/\n(?=##? )/g)
    .map((section) => section.trim())
    .filter(Boolean);
  const queryTokens = tokenize(userText);
  const scoredSections = sections
    .map((section) => ({
      score: Array.from(tokenize(section)).filter((token) => queryTokens.has(token)).length,
      section,
    }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score);
  const bestSections = scoredSections.slice(0, 2).map(({ section }) =>
    section
      .replace(/^#+\s+/gm, "")
      .split("\n")
      .filter((line) => line.trim().length > 0)
      .slice(0, 5)
      .join(" "),
  );

  if (bestSections.length === 0) {
    return "I do not see a directly supported answer in the CV. Eugene is a Staff Software Engineer focused on applied AI and autonomous agents, with deep TypeScript, React, Node.js, PostgreSQL, and cloud infrastructure experience.";
  }

  return `From Eugene's CV: ${bestSections.join(" ")}`;
}

function tokenize(value: string) {
  return new Set(
    value
      .toLowerCase()
      .replace(/[^a-z0-9+#/.-]+/g, " ")
      .split(/\s+/)
      .filter((token) => token.length > 2),
  );
}

function writeBanner(term: AssistantTerminalApi) {
  term.writeln("\x1b[32mEugene Mirotin CV Assistant\x1b[0m");
  term.writeln("browser-local assistant session");
  term.writeln("");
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
