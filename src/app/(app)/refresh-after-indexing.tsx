"use client";

import { useRefreshAfterIndexing } from "@/lib/search/use-refresh-after-indexing";

/** Refreshes a server-rendered page when background OCR or indexing ends. */
export function RefreshAfterIndexing() {
  useRefreshAfterIndexing();
  return null;
}
