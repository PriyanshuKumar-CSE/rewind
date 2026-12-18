// One indexing run per tab at a time, shared by every component that shows
// or starts it. Components read the state with useSyncExternalStore.
import {
  listNeedingOcr,
  ocrResource,
  stopOcr,
} from "@/lib/resources/ocr-browser";
import { createClient } from "@/lib/supabase/client";

import { type ModelProgress, onModelProgress } from "./embedder";
import {
  embedQuestions,
  embedTopics,
  indexResource,
  listUnembeddedQuestions,
  listUnembeddedTopics,
  listUnindexed,
} from "./indexer";

/** Topics or questions embedded per batch. */
const BATCH = 16;

export type IndexState =
  | { status: "idle" }
  | {
      status: "working";
      /**
       * What is being done: reading scans (OCR), indexing files, or
       * matching syllabus topics or exam questions.
       */
      phase: "ocr" | "files" | "topics" | "questions";
      /** Pages for OCR; files, topics or questions otherwise. */
      done: number;
      total: number;
      /** During OCR: which of the scans is being read. */
      scan?: { index: number; count: number };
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

/** Embeds a list in batches, reporting progress; returns failed batches. */
async function embedInBatches<T>(
  phase: "topics" | "questions",
  list: () => Promise<T[]>,
  embed: (items: T[]) => Promise<void>,
): Promise<number> {
  const items = await list();
  let failed = 0;
  for (let start = 0; start < items.length; start += BATCH) {
    setState({
      status: "working",
      phase,
      done: start,
      total: items.length,
      download: state.status === "working" ? state.download : null,
    });
    try {
      await embed(items.slice(start, start + BATCH));
    } catch (error) {
      failed += 1;
      console.error(`[indexing ${phase}]`, error);
    }
  }
  return failed;
}

/** Runs OCR on stored scans and images; returns how many failed. */
async function readScans(
  supabase: ReturnType<typeof createClient>,
): Promise<number> {
  const scans = await listNeedingOcr(supabase);
  if (scans.length === 0) return 0;
  let failed = 0;
  try {
    for (const [index, scan] of scans.entries()) {
      try {
        await ocrResource(supabase, scan, (done, total) =>
          setState({
            status: "working",
            phase: "ocr",
            done,
            total,
            scan: { index, count: scans.length },
            download: null,
          }),
        );
      } catch (error) {
        failed += 1;
        console.error("[ocr]", error);
      }
    }
  } finally {
    await stopOcr();
  }
  return failed;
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
      failed += await readScans(supabase);
      const targets = await listUnindexed(supabase);
      for (const [index, target] of targets.entries()) {
        setState({
          status: "working",
          phase: "files",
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

      failed += await embedInBatches(
        "topics",
        () => listUnembeddedTopics(supabase),
        (items) => embedTopics(supabase, items),
      );
      failed += await embedInBatches(
        "questions",
        () => listUnembeddedQuestions(supabase),
        (items) => embedQuestions(supabase, items),
      );
    } while (rerun);
  } catch (error) {
    failed = Math.max(failed, 1);
    console.error("[indexing]", error);
  } finally {
    running = false;
    setState(failed > 0 ? { status: "failed", failed } : IDLE);
  }
}
