// Runs the embedding model off the main thread. The model (~34 MB) is
// downloaded from the Hugging Face CDN on first use and cached by the browser.
import {
  env,
  type FeatureExtractionPipeline,
  pipeline,
} from "@huggingface/transformers";

import {
  MODEL_DTYPE,
  MODEL_ID,
  type WorkerRequest,
  type WorkerResponse,
} from "./embedding-model";

env.allowLocalModels = false;

const post = (message: WorkerResponse) => self.postMessage(message);

let extractor: Promise<FeatureExtractionPipeline> | null = null;

function load(): Promise<FeatureExtractionPipeline> {
  extractor ??= pipeline("feature-extraction", MODEL_ID, {
    dtype: MODEL_DTYPE,
    progress_callback: (info) => {
      if (info.status === "progress_total") {
        post({ type: "progress", loaded: info.loaded, total: info.total });
      }
    },
  }).catch((error: unknown) => {
    extractor = null; // allow a retry, e.g. after the network comes back
    throw error;
  });
  return extractor;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { id, texts } = event.data;
  try {
    const run = await load();
    const output = await run(texts, { pooling: "mean", normalize: true });
    post({ type: "result", id, vectors: output.tolist() as number[][] });
  } catch (error) {
    post({
      type: "error",
      id,
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
