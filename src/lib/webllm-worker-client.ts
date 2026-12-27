export type InitProgress = {
  progress?: number;
  text?: string;
};

export type ChatMessage = {
  role: "assistant" | "system" | "user";
  content: string;
};

export type ChatCompletionRequest = {
  messages: Array<ChatMessage>;
  temperature?: number;
  max_tokens?: number;
  seed?: number;
  response_format?: {
    type: "json_object";
    schema?: string;
  };
  tools?: Array<unknown>;
  tool_choice?: "auto" | "none";
  extra_body?: {
    enable_thinking?: boolean;
  };
};

export type ChatCompletionResponse = {
  choices: Array<{
    finish_reason?: string;
    message?: {
      content?: string | null;
      tool_calls?: Array<{
        function?: {
          name?: string;
          arguments?: string;
        };
      }>;
    };
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
  };
};

export type WebLlmEngine = {
  modelId: string;
  chat: {
    completions: {
      /** Pass `onDelta` to stream: it receives each piece of text as the model writes it. */
      create: (
        request: ChatCompletionRequest,
        onDelta?: (delta: string) => void,
      ) => Promise<ChatCompletionResponse>;
    };
  };
  unload: () => Promise<void>;
  terminate: () => void;
};

type CreateWebLlmEngineOptions = {
  modelId: string;
  contextWindowSize?: number | undefined;
  onProgress?: (progress: InitProgress) => void;
};

type WorkerLoadRequest = {
  id: number;
  type: "load";
  modelId: string;
  contextWindowSize?: number | undefined;
};

type WorkerChatCompletionRequest = {
  id: number;
  type: "chatCompletion";
  request: ChatCompletionRequest;
  stream: boolean;
};

type WorkerUnloadRequest = {
  id: number;
  type: "unload";
};

type WorkerIsDownloadedRequest = {
  id: number;
  type: "isDownloaded";
  modelId: string;
};

type ClientWorkerRequest =
  | Omit<WorkerIsDownloadedRequest, "id">
  | Omit<WorkerLoadRequest, "id">
  | Omit<WorkerChatCompletionRequest, "id">
  | Omit<WorkerUnloadRequest, "id">;

type WorkerProgressResponse = {
  id: number;
  type: "progress";
  progress: InitProgress;
};

type WorkerDeltaResponse = {
  id: number;
  type: "delta";
  delta: string;
};

type WorkerResultResponse = {
  id: number;
  type: "result";
  result: unknown;
};

type WorkerErrorResponse = {
  id: number;
  type: "error";
  error: string;
};

type WorkerResponse =
  | WorkerProgressResponse
  | WorkerDeltaResponse
  | WorkerResultResponse
  | WorkerErrorResponse;

type RequestListeners = {
  onDelta?: ((delta: string) => void) | undefined;
  onProgress?: ((progress: InitProgress) => void) | undefined;
};

type PendingRequest = RequestListeners & {
  reject: (reason?: unknown) => void;
  resolve: (value: unknown) => void;
};

export async function createWebLlmEngine({
  contextWindowSize,
  modelId,
  onProgress,
}: CreateWebLlmEngineOptions): Promise<WebLlmEngine> {
  const client = createWorkerClient();
  const loadResult = (await client.request(
    {
      contextWindowSize,
      modelId,
      type: "load",
    },
    { onProgress },
  )) as { modelId: string };

  return {
    chat: {
      completions: {
        create: (request, onDelta) =>
          client.request(
            {
              request,
              stream: onDelta !== undefined,
              type: "chatCompletion",
            },
            { onDelta },
          ) as Promise<ChatCompletionResponse>,
      },
    },
    modelId: loadResult.modelId,
    terminate: () => {
      client.terminate();
    },
    unload: () =>
      client.request({
        type: "unload",
      }) as Promise<void>,
  };
}

/** Whether the browser still holds the whole model, so loading it needs no download. */
export async function isModelDownloaded(modelId: string): Promise<boolean> {
  const client = createWorkerClient();

  try {
    return (await client.request({ modelId, type: "isDownloaded" })) === true;
  } catch {
    return false;
  } finally {
    client.terminate();
  }
}

function createWorkerClient() {
  return new WebLlmWorkerClient(
    new Worker(new URL("../workers/webllm.worker.ts", import.meta.url), {
      type: "module",
    }),
  );
}

class WebLlmWorkerClient {
  private nextRequestId = 1;
  private readonly pendingRequests = new Map<number, PendingRequest>();

  constructor(private readonly worker: Worker) {
    worker.addEventListener("message", (event: MessageEvent<WorkerResponse>) => {
      this.handleMessage(event.data);
    });
    worker.addEventListener("error", (event) => {
      this.rejectAll(event.message || "WebLLM worker failed.");
    });
    worker.addEventListener("messageerror", () => {
      this.rejectAll("WebLLM worker sent an unreadable message.");
    });
  }

  request(request: ClientWorkerRequest, listeners: RequestListeners = {}): Promise<unknown> {
    const id = this.nextRequestId;
    this.nextRequestId += 1;

    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, {
        ...listeners,
        reject,
        resolve,
      });
      this.worker.postMessage({
        ...request,
        id,
      });
    });
  }

  terminate() {
    this.rejectAll("WebLLM worker was terminated.");
    this.worker.terminate();
  }

  private handleMessage(response: WorkerResponse) {
    const pendingRequest = this.pendingRequests.get(response.id);
    if (!pendingRequest) {
      return;
    }

    if (response.type === "progress") {
      pendingRequest.onProgress?.(response.progress);
      return;
    }

    if (response.type === "delta") {
      pendingRequest.onDelta?.(response.delta);
      return;
    }

    this.pendingRequests.delete(response.id);

    if (response.type === "error") {
      pendingRequest.reject(new Error(response.error));
      return;
    }

    pendingRequest.resolve(response.result);
  }

  private rejectAll(message: string) {
    for (const pendingRequest of this.pendingRequests.values()) {
      pendingRequest.reject(new Error(message));
    }
    this.pendingRequests.clear();
  }
}
