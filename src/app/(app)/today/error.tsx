"use client";

import { LoadError } from "@/components/load-error";

export default function TodayError({
  retry,
}: {
  error: Error;
  retry: () => void;
}) {
  return <LoadError title="We couldn’t load today" retry={retry} />;
}
