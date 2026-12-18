"use client";

import { LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import {
  getIndexState,
  getServerIndexState,
  runIndexing,
  subscribeIndexState,
} from "@/lib/search/background-index";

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
      className="fixed bottom-4 left-4 z-20 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border bg-background px-3.5 py-2 text-xs shadow-sm"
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
            <span>
              {state.phase === "files"
                ? `Indexing for search by meaning · ${state.done + 1} of ${state.total}`
                : state.phase === "topics"
                  ? `Matching syllabus topics to your files · ${state.done} of ${state.total}`
                  : `Matching exam questions to topics · ${state.done} of ${state.total}`}
            </span>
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
              ? "Something couldn't be indexed for search by meaning."
              : `${state.failed} items couldn't be indexed for search by meaning.`}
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
