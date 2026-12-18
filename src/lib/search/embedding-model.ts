// The embedding model used for semantic search. Changing MODEL_VERSION makes
// every resource re-index itself with the new model in the background.

export const MODEL_ID = "Supabase/gte-small";
export const MODEL_DTYPE = "q8";
export const MODEL_VERSION = "gte-small-q8-v1";
export const EMBEDDING_DIMS = 384;
/** Cosine similarity at or above which a passage counts as related (see ADR 0003). */
export const MIN_SIMILARITY = 0.82;
/** Similarity at or above which a passage is shown as a strong match. */
export const STRONG_SIMILARITY = 0.87;

export type WorkerRequest = { id: number; texts: string[] };

export type WorkerResponse =
  | { type: "progress"; loaded: number; total: number }
  | { type: "result"; id: number; vectors: number[][] }
  | { type: "error"; id: number; message: string };
