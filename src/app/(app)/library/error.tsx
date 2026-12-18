"use client";

import { LoadError } from "@/components/load-error";

export default function LibraryError({
  retry,
}: {
  error: Error;
  retry: () => void;
}) {
  return <LoadError title="We couldn’t load your library" retry={retry} />;
}
