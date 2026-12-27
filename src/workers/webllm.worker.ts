import {
  CreateMLCEngine,
  hasModelInCache,
  type ChatCompletion,
  type ChatCompletionRequest,
  type InitProgressReport,
  type MLCEngine,
} from "@mlc-ai/web-llm";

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

type WorkerRequest =
  | WorkerIsDownloadedRequest
  | WorkerLoadRequest
  | WorkerChatCompletionRequest
  | WorkerUnloadRequest;

type WorkerResponse =
  | {
      id: number;
      type: "progress";
      progress: InitProgressReport;
    }
  | {
      id: number;
      type: "delta";
      delta: string;
    }
  | {
      id: number;
      type: "result";
      result: unknown;
    }
  | {
      id: number;
      type: "error";
      error: string;
    };

let engine: MLCEngine | null = null;
let loadedModelId: string | null = null;

self.onmessage = (message: MessageEvent<WorkerRequest>) => {
  void handleRequest(message.data);
};

async function handleRequest(request: WorkerRequest) {
  try {
    if (request.type === "isDownloaded") {
      postResult(request.id, await hasModelInCache(request.modelId));
      return;
    }

    if (request.type === "load") {
      const modelId = await loadModel(request);
      postResult(request.id, { modelId });
      return;
    }

    if (request.type === "chatCompletion") {
      if (!engine) {
        throw new Error("WebLLM engine has not been loaded.");
      }

      const response = request.stream
        ? await streamCompletion(engine, request)
        : ((await engine.chat.completions.create(request.request)) as ChatCompletion);
      postResult(request.id, response);
      return;
    }

    await engine?.unload();
    engine = null;
    loadedModelId = null;
    postResult(request.id, undefined);
  } catch (error) {
    postError(request.id, getErrorMessage(error));
  }
}

async function loadModel(request: WorkerLoadRequest) {
  const { contextWindowSize, modelId } = request;
  if (engine && loadedModelId === modelId) {
    return modelId;
  }

  await engine?.unload();
  loadedModelId = null;
  engine = await CreateMLCEngine(
    modelId,
    {
      initProgressCallback: (progress) => {
        postMessage({
          id: request.id,
          progress,
          type: "progress",
        } satisfies WorkerResponse);
      },
    },
    contextWindowSize ? { context_window_size: contextWindowSize } : undefined,
  );
  loadedModelId = modelId;

  return modelId;
}

async function streamCompletion(
  mlcEngine: MLCEngine,
  { id, request }: WorkerChatCompletionRequest,
) {
  const chunks = await mlcEngine.chat.completions.create({
    ...request,
    stream: true,
    stream_options: { include_usage: true },
  });
  let content = "";
  let finishReason: string | undefined;
  let usage: ChatCompletion["usage"];

  for await (const chunk of chunks) {
    const choice = chunk.choices.at(0);
    const delta = choice?.delta.content;

    if (delta) {
      content += delta;
      postMessage({ delta, id, type: "delta" } satisfies WorkerResponse);
    }

    finishReason = choice?.finish_reason ?? finishReason;
    usage = chunk.usage ?? usage;
  }

  return {
    choices: [{ finish_reason: finishReason, message: { content } }],
    usage,
  };
}

function postResult(id: number, result: unknown) {
  postMessage({
    id,
    result,
    type: "result",
  } satisfies WorkerResponse);
}

function postError(id: number, error: string) {
  postMessage({
    error,
    id,
    type: "error",
  } satisfies WorkerResponse);
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
