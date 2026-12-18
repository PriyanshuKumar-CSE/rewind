"use client";

import { LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import {
  getIndexState,
  getServerIndexState,
  type IndexState,
  runIndexing,
  subscribeIndexState,
} from "@/lib/search/background-index";

type Working = Extract<IndexState, { status: "working" }>;

function describeWork({ phase, done, total, scan }: Working): string {
  switch (phase) {
    case "ocr": {
      const file =
        scan && scan.count > 1
          ? ` · file ${scan.index + 1} of ${scan.count}`
          : "";
      return `Reading scanned pages (OCR) · page ${Math.min(done + 1, total)} of ${total}${file}`;
    }
    case "files":
      return `Indexing for search by meaning · ${done + 1} of ${total}`;
    case "topics":
      return `Matching syllabus topics to your files · ${done} of ${total}`;
    case "questions":
      return `Matching exam questions to topics · ${done} of ${total}`;
  }
}

/**
 * Starts background indexing for search-by-meaning and shows its progress.
 * Renders nothing when there is no work.
 */
export function IndexStatus() {
  const state = useSyncExternalStore(
    subscribeIndexState,
    getIndexState,
    getServerIndexState,
  );

  useEffect(() => {
    void runIndexing();
  }, []);

  if (state.status === "idle") return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-30 md:bottom-4 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border bg-background px-3.5 py-2 text-xs shadow-sm"
    >
      {state.status === "working" ? (
        <>
          <LoaderCircle
            aria-hidden
            className="size-3.5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
          />
          {state.download ? (
            <span>
              Downloading the search model, one time only ·{" "}
              {Math.round((state.download.loaded / state.download.total) * 100)}
              %
            </span>
          ) : (
            <span>{describeWork(state)}</span>
          )}
        </>
      ) : (
        <>
          <TriangleAlert
            aria-hidden
            className="size-3.5 shrink-0 text-warning"
          />
          <span>
            {state.failed === 1
              ? "Something couldn't be read or indexed for search."
              : `${state.failed} items couldn't be read or indexed for search.`}
          </span>
          <Button
            size="xs"
            variant="ghost"
            className="-my-1"
            onClick={() => void runIndexing()}
          >
            Retry
          </Button>
        </>
      )}
    </div>
  );
}
