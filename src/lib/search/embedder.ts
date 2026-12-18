// Browser-side access to the embedding worker. One worker is shared by the
// whole tab and started on first use.
import type { WorkerRequest, WorkerResponse } from "./embedding-model";

type Pending = {
  resolve: (vectors: number[][]) => void;
  reject: (error: Error) => void;
};

export type ModelProgress = { loaded: number; total: number };

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, Pending>();
const progressListeners = new Set<(progress: ModelProgress) => void>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./embed.worker.ts", import.meta.url), {
    type: "module",
  });
  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const message = event.data;
    if (message.type === "progress") {
      for (const listener of progressListeners) listener(message);
      return;
    }
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.type === "result") request.resolve(message.vectors);
    else request.reject(new Error(message.message));
  };
  worker.onerror = (event) => {
    const error = new Error(event.message || "The search model stopped.");
    for (const request of pending.values()) request.reject(error);
    pending.clear();
    worker?.terminate();
    worker = null;
  };
  return worker;
}

/** Embeds texts with the semantic search model; vectors are normalised. */
export function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return Promise.resolve([]);
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    const request: WorkerRequest = { id, texts };
    getWorker().postMessage(request);
  });
}

/** Reports model download progress (only on first use in a browser). */
export function onModelProgress(
  listener: (progress: ModelProgress) => void,
): () => void {
  progressListeners.add(listener);
  return () => progressListeners.delete(listener);
}

/** pgvector's text format, which is how the API accepts vectors. */
export function toPgVector(vector: number[]): string {
  return `[${vector.join(",")}]`;
}
