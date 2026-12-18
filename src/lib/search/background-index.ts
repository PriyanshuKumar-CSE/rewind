// One indexing run per tab at a time, shared by every component that shows
// or starts it. Components read the state with useSyncExternalStore.
import { createClient } from "@/lib/supabase/client";

import { type ModelProgress, onModelProgress } from "./embedder";
import { indexResource, listUnindexed } from "./indexer";

export type IndexState =
  | { status: "idle" }
  | {
      status: "working";
      done: number;
      total: number;
      download: ModelProgress | null;
    }
  | { status: "failed"; failed: number };

const IDLE: IndexState = { status: "idle" };

let state: IndexState = IDLE;
const listeners = new Set<() => void>();
let running = false;
let rerun = false;

function setState(next: IndexState) {
  state = next;
  for (const listener of listeners) listener();
}

export function subscribeIndexState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getIndexState = (): IndexState => state;
export const getServerIndexState = (): IndexState => IDLE;

// Show model download progress while a run is waiting for the model.
if (typeof window !== "undefined") {
  onModelProgress((download) => {
    if (state.status !== "working") return;
    setState({
      ...state,
      download: download.loaded < download.total ? download : null,
    });
  });
}

/**
 * Indexes every ready resource that isn't indexed yet. Calling it while a
 * run is in progress schedules one more pass, so new uploads are picked up.
 */
export async function runIndexing(): Promise<void> {
  if (running) {
    rerun = true;
    return;
  }
  running = true;
  const supabase = createClient();
  let failed = 0;
  try {
    do {
      rerun = false;
      failed = 0;
      const targets = await listUnindexed(supabase);
      for (const [index, target] of targets.entries()) {
        setState({
          status: "working",
          done: index,
          total: targets.length,
          download: state.status === "working" ? state.download : null,
        });
        try {
          await indexResource(supabase, target);
        } catch (error) {
          failed += 1;
          console.error("[indexing]", error);
        }
      }
    } while (rerun);
  } catch (error) {
    failed = Math.max(failed, 1);
    console.error("[indexing]", error);
  } finally {
    running = false;
    setState(failed > 0 ? { status: "failed", failed } : IDLE);
  }
}
