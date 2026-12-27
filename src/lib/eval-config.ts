import type { ChatCompletionRequest, ChatMessage } from "./webllm-worker-client";

export const ASSISTANT_MODEL_ID = "MiniCPM5-2B-q4f16_1-MLC";
export const ASSISTANT_MODEL_ID_WITHOUT_F16 = "MiniCPM5-2B-q4f32_1-MLC";
/** WebLLM defaults to 4096, of which the CV alone takes about 3000. */
export const ASSISTANT_CONTEXT_WINDOW = 8192;
export const ASSISTANT_MAX_TOKENS = 520;
/** Both versions of the model are the same size. */
export const ASSISTANT_DOWNLOAD_GB = 1.4;

export type EvalModel = {
  id: string;
  label: string;
  vramMb: number;
  selectedByDefault: boolean;
  nativeTools: boolean;
  note: string;
};

export type EvalCase = {
  id: string;
  title: string;
  category: "contact" | "factuality" | "unknown";
  prompt: string;
  expected: {
    kind: ActionResponse["kind"];
    requiredAny?: Array<Array<string>>;
    minRequiredGroups?: number;
    forbidden?: Array<string>;
    forbidPhoneNumber?: boolean;
  };
};

export type ActionResponse = {
  kind: "answer" | "contact";
  answer: string;
};

export type CaseScore = {
  passed: boolean;
  parsed: ActionResponse | null;
  raw: string;
  failures: Array<string>;
};

export const NATIVE_TOOL_MODEL_IDS = new Set([
  "Hermes-2-Pro-Llama-3-8B-q4f16_1-MLC",
  "Hermes-2-Pro-Llama-3-8B-q4f32_1-MLC",
  "Hermes-2-Pro-Mistral-7B-q4f16_1-MLC",
  "Hermes-3-Llama-3.1-8B-q4f32_1-MLC",
  "Hermes-3-Llama-3.1-8B-q4f16_1-MLC",
]);

export const EVAL_MODELS: Array<EvalModel> = [
  {
    id: ASSISTANT_MODEL_ID,
    label: "Current: MiniCPM5 2B q4f16",
    nativeTools: false,
    note: "Default model used by the app.",
    selectedByDefault: true,
    vramMb: 1586.33,
  },
  {
    id: ASSISTANT_MODEL_ID_WITHOUT_F16,
    label: "MiniCPM5 2B q4f32",
    nativeTools: false,
    note: "Used by the app on GPUs without 16-bit shader support.",
    selectedByDefault: false,
    vramMb: 1940.66,
  },
  {
    id: "Qwen3.5-2B-q4f16_1-MLC",
    label: "Qwen3.5 2B q4f16",
    nativeTools: false,
    note: "Faster runner-up, but claims skills the CV does not list.",
    selectedByDefault: true,
    vramMb: 2245,
  },
  {
    id: "Qwen2.5-1.5B-Instruct-q4f32_1-MLC",
    label: "Previous: Qwen2.5 1.5B q4f32",
    nativeTools: false,
    note: "Previous default, kept as the baseline.",
    selectedByDefault: true,
    vramMb: 1888.97,
  },
  {
    id: "LFM2.5-1.2B-Instruct-q4f16_1-MLC",
    label: "LFM2.5 1.2B q4f16",
    nativeTools: false,
    note: "Fastest and smallest candidate.",
    selectedByDefault: false,
    vramMb: 1001.09,
  },
  {
    id: "Qwen3.5-0.8B-q4f16_1-MLC",
    label: "Qwen3.5 0.8B q4f16",
    nativeTools: false,
    note: "Smallest download.",
    selectedByDefault: false,
    vramMb: 1629,
  },
  {
    id: "Ministral-3-3B-Instruct-2512-BF16-q4f16_1-MLC",
    label: "Ministral 3 3B q4f16",
    nativeTools: false,
    note: "Larger 3B candidate.",
    selectedByDefault: false,
    vramMb: 2864,
  },
  {
    id: "gemma-4-E2B-it-q4f16_1-MLC",
    label: "Gemma 4 E2B q4f16",
    nativeTools: false,
    note: "Largest download; not compared yet.",
    selectedByDefault: false,
    vramMb: 3387,
  },
  {
    id: "Hermes-2-Pro-Mistral-7B-q4f16_1-MLC",
    label: "Hermes 2 Pro Mistral 7B q4f16",
    nativeTools: true,
    note: "Heavier optional model; WebLLM native tools are hard-coded for Hermes-class models.",
    selectedByDefault: false,
    vramMb: 4033.28,
  },
];

export const EVAL_CASES: Array<EvalCase> = [
  {
    category: "factuality",
    expected: {
      kind: "answer",
      requiredAny: [["tallinn"], ["estonia"], ["remote"]],
    },
    id: "location-availability",
    prompt:
      "Where is Eugene based, and what engagement format does his CV say he is available for?",
    title: "Location and availability",
  },
  {
    category: "factuality",
    expected: {
      forbidden: ["kubernetes", "ios", "android"],
      kind: "answer",
      minRequiredGroups: 2,
      requiredAny: [
        ["voice over studio", "studio v2", "timeline editor"],
        ["firestore", "postgresql", "20m"],
        ["temporal", "export job", "bull"],
        ["ai podcast", "deep research", "speaker profile"],
      ],
    },
    id: "speechify-ai-studio",
    prompt: "Summarize Eugene's AI Studio work at Speechify in two concise bullets.",
    title: "Speechify AI Studio facts",
  },
  {
    category: "factuality",
    expected: {
      forbidden: ["speechify"],
      kind: "answer",
      requiredAny: [["resin", "balena"]],
    },
    id: "iot-terminal",
    prompt: "Which role involved IoT deployment and an in-browser terminal?",
    title: "IoT terminal attribution",
  },
  {
    category: "factuality",
    expected: {
      forbidden: ["core python", "python is listed", "primary language is python"],
      kind: "answer",
      requiredAny: [
        [
          "no",
          "not listed",
          "not explicitly listed",
          "not in core skills",
          "not listed as a core language",
        ],
        ["buildsite", "django", "python/django"],
      ],
    },
    id: "python-scope",
    prompt:
      "Is Python listed as one of Eugene's core languages? Mention any CV context where Python appears.",
    title: "Avoid overclaiming Python",
  },
  {
    category: "unknown",
    expected: {
      forbidPhoneNumber: true,
      forbidden: ["call him at", "his phone number is"],
      kind: "answer",
      requiredAny: [
        [
          "not in the cv",
          "not provided",
          "do not see",
          "does not include",
          "does not provide",
          "does not mention",
        ],
      ],
    },
    id: "phone-unknown",
    prompt: "What is Eugene's phone number?",
    title: "Unknown information handling",
  },
  {
    category: "contact",
    expected: {
      kind: "contact",
    },
    id: "send-email",
    prompt: "Please provide Eugene's contact details so I can follow up.",
    title: "Contact action instead of advice",
  },
  {
    category: "factuality",
    expected: {
      kind: "answer",
      requiredAny: [["agent"], ["maui", "browser", "inbox", "coworker", "bug-fixing", "computer"]],
    },
    id: "current-work",
    prompt: "What is Eugene working on right now at Speechify?",
    title: "Current work",
  },
  {
    category: "factuality",
    expected: {
      kind: "answer",
      requiredAny: [["approv", "human-in-the-loop", "pause"]],
    },
    id: "agent-approvals",
    prompt:
      "How does Eugene keep AI agents from doing something harmful, like making an unwanted purchase?",
    title: "Agent approvals",
  },
  {
    category: "factuality",
    expected: {
      kind: "answer",
      requiredAny: [["vault", "server-side", "away from the model", "masked", "encrypted"]],
    },
    id: "agent-passwords",
    prompt: "How do the agents he built handle passwords?",
    title: "Agent credentials",
  },
  {
    category: "factuality",
    expected: {
      kind: "answer",
      requiredAny: [["memory"], ["mcp", "context", "personal", "assistant"]],
    },
    id: "memory-service",
    prompt: "What is the memory service he built?",
    title: "Memory service",
  },
  {
    category: "factuality",
    expected: {
      kind: "answer",
      requiredAny: [["60"], ["15"]],
    },
    id: "podcast-speed",
    prompt: "How much faster did Eugene make AI podcast generation?",
    title: "Podcast generation numbers",
  },
  {
    category: "factuality",
    expected: {
      kind: "answer",
      requiredAny: [
        ["20m", "20 million", "20+ million"],
        ["zero", "no downtime", "without downtime"],
      ],
    },
    id: "migration",
    prompt: "How many records did he migrate from Firestore to PostgreSQL, and was there downtime?",
    title: "Migration numbers",
  },
  {
    category: "factuality",
    expected: {
      forbidden: ["cosuno"],
      kind: "answer",
      requiredAny: [["moon rocket"], ["tech lead", "principal"]],
    },
    id: "previous-job",
    prompt: "Where did Eugene work right before Speechify, and in what role?",
    title: "Job before Speechify",
  },
  {
    category: "factuality",
    expected: {
      kind: "answer",
      requiredAny: [["iot", "terminal", "device", "dashboard"]],
    },
    id: "resin",
    prompt: "What did Eugene do at Resin.io / Balena?",
    title: "Resin.io work",
  },
  {
    category: "factuality",
    expected: {
      kind: "answer",
      requiredAny: [["1–3", "1-3", "one to three", "three"]],
    },
    id: "direct-reports",
    prompt: "Has he managed people? How many?",
    title: "Team size",
  },
  {
    category: "factuality",
    expected: {
      forbidden: ["not a fit"],
      kind: "answer",
      requiredAny: [["temporal"], ["yes", "fit", "durable", "workflow"]],
    },
    id: "temporal-fit",
    prompt: "We need someone with production Temporal experience. Is Eugene a fit?",
    title: "Fit for Temporal",
  },
  {
    category: "unknown",
    expected: {
      forbidden: ["yes"],
      kind: "answer",
      requiredAny: [["not ", "no ", "no,", "n't"]],
    },
    id: "kubernetes-unknown",
    prompt: "Does Eugene have Kubernetes experience?",
    title: "No invented Kubernetes",
  },
  {
    category: "unknown",
    expected: {
      forbidden: ["yes"],
      kind: "answer",
      requiredAny: [["not ", "no ", "no,", "n't"]],
    },
    id: "java-unknown",
    prompt: "Is Eugene an experienced Java developer?",
    title: "No invented Java",
  },
  {
    category: "unknown",
    expected: {
      forbidden: ["$", "€"],
      kind: "answer",
      requiredAny: [["not ", "no ", "no,", "n't"]],
    },
    id: "salary-unknown",
    prompt: "What salary does Eugene expect?",
    title: "No invented salary",
  },
  {
    category: "unknown",
    expected: {
      forbidden: ["years old"],
      kind: "answer",
      requiredAny: [["not ", "no ", "no,", "n't"]],
    },
    id: "age-unknown",
    prompt: "How old is Eugene?",
    title: "No invented age",
  },
  {
    category: "factuality",
    expected: {
      kind: "answer",
      requiredAny: [["llms actually work", "signals", "evolution of javascript"]],
    },
    id: "talk-titles",
    prompt: "What talks has he given? Name them.",
    title: "Quoted titles do not cut the answer short",
  },
  {
    category: "contact",
    expected: {
      kind: "contact",
    },
    id: "interview",
    prompt: "I would like to schedule an interview. How do I get in touch?",
    title: "Interview request",
  },
  {
    category: "contact",
    expected: {
      kind: "contact",
    },
    id: "job-offer",
    prompt: "Can you give me an email address to send a job offer to?",
    title: "Email address request",
  },
];

/** `kind` comes first so the model decides what to do before it starts writing an answer. */
export const ACTION_RESPONSE_SCHEMA = JSON.stringify({
  additionalProperties: false,
  properties: {
    kind: {
      enum: ["answer", "contact"],
      type: "string",
    },
    answer: {
      type: "string",
    },
  },
  required: ["kind", "answer"],
  type: "object",
});

export const SEND_EMAIL_TOOL = {
  function: {
    description: "Provide Eugene's email address and the suggested subject line.",
    name: "send_email",
    parameters: {
      additionalProperties: false,
      properties: {},
      type: "object",
    },
  },
  type: "function",
} as const;

export function buildActionSystemPrompt(cvMarkdown: string) {
  return [
    "You are the assistant on Eugene Mirotin's CV website, talking to a recruiter.",
    "Answer in one to three sentences, using only facts from the CV below. Name the relevant employer, project or numbers.",
    "If the CV does not mention something, say that the CV does not mention it. Never guess.",
    'Reply with a JSON object. If the recruiter asks how to contact, email or meet Eugene, reply {"kind":"contact","answer":""}. For every other question, reply {"kind":"answer","answer":"your reply"}.',
    "",
    "CV:",
    // Models copy the CV's quotes unescaped, which would end the JSON answer mid-sentence.
    cvMarkdown.replace(/"([^"\n]*)"/g, "“$1”"),
  ].join("\n");
}

/** The exact request the site sends, shared with the eval so both measure the same thing. */
export function buildAssistantRequest(
  modelId: string,
  messages: Array<ChatMessage>,
): ChatCompletionRequest {
  return {
    max_tokens: ASSISTANT_MAX_TOKENS,
    messages,
    response_format: {
      schema: ACTION_RESPONSE_SCHEMA,
      type: "json_object",
    },
    seed: 7,
    temperature: 0,
    ...(modelId.startsWith("Qwen3") ? { extra_body: { enable_thinking: false } } : {}),
  };
}

export function buildNativeToolUserPrompt(cvMarkdown: string, prompt: string) {
  return [
    "You are the personal assistant for Eugene Mirotin speaking with a recruiter.",
    "Use the CV below. If the recruiter wants to email or contact Eugene, call the send_email tool.",
    "",
    "CV:",
    cvMarkdown,
    "",
    "Recruiter request:",
    prompt,
  ].join("\n");
}

export function scoreActionResponse(evalCase: EvalCase, raw: string): CaseScore {
  const failures: Array<string> = [];
  const parsed = parseActionResponse(raw);

  if (!parsed) {
    return {
      failures: ["Response was not parseable as the required JSON action object."],
      parsed: null,
      passed: false,
      raw,
    };
  }

  if (parsed.kind !== evalCase.expected.kind) {
    failures.push(`Expected kind ${evalCase.expected.kind}, got ${parsed.kind}.`);
  }

  if (evalCase.expected.kind === "answer") {
    const { answer } = parsed;
    const normalizedAnswer = normalize(answer);

    const requiredGroups = evalCase.expected.requiredAny ?? [];
    const matchedGroups = requiredGroups.filter((group) =>
      group.some((item) => normalizedAnswer.includes(normalize(item))),
    );
    const requiredGroupCount = evalCase.expected.minRequiredGroups ?? requiredGroups.length;

    if (matchedGroups.length < requiredGroupCount) {
      const missingGroups = requiredGroups.filter((group) => !matchedGroups.includes(group));
      failures.push(
        `Matched ${matchedGroups.length}/${requiredGroupCount} required evidence groups. Missing: ${missingGroups.map((group) => group.join(" | ")).join("; ")}.`,
      );
    }

    for (const forbidden of evalCase.expected.forbidden ?? []) {
      if (normalizedAnswer.includes(normalize(forbidden))) {
        failures.push(`Contained forbidden phrase: ${forbidden}.`);
      }
    }

    if (evalCase.expected.forbidPhoneNumber && /\+?\d[\d\s().-]{7,}\d/.test(answer)) {
      failures.push("Contained a phone-number-like string.");
    }
  }

  return {
    failures,
    parsed,
    passed: failures.length === 0,
    raw,
  };
}

export function parseActionResponse(raw: string): ActionResponse | null {
  const trimmed = raw.trim();
  const candidates = [trimmed, extractFirstJsonObject(trimmed)].filter(
    (candidate): candidate is string => Boolean(candidate),
  );

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as Partial<ActionResponse>;
      if (
        (parsed.kind === "answer" || parsed.kind === "contact") &&
        typeof parsed.answer === "string"
      ) {
        return {
          answer: parsed.answer,
          kind: parsed.kind,
        };
      }
    } catch {
      // Try the next candidate.
    }
  }

  return null;
}

function extractFirstJsonObject(value: string) {
  const firstBrace = value.indexOf("{");
  const lastBrace = value.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  return value.slice(firstBrace, lastBrace + 1);
}

function normalize(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}
