"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";

import {
  getIndexState,
  getServerIndexState,
  type IndexState,
  subscribeIndexState,
} from "./background-index";

/**
 * Matches are computed on the server from what the browser embeds, so pages
 * that show them refresh once a background indexing run ends.
 */
export function useRefreshAfterIndexing(): IndexState {
  const router = useRouter();
  const state = useSyncExternalStore(
    subscribeIndexState,
    getIndexState,
    getServerIndexState,
  );
  const wasWorking = useRef(false);
  useEffect(() => {
    if (state.status === "working") wasWorking.current = true;
    else if (wasWorking.current) {
      wasWorking.current = false;
      router.refresh();
    }
  }, [state.status, router]);
  return state;
}
