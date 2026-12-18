"use client";

import { LoadError } from "@/components/load-error";

export default function PlannerError({
  retry,
}: {
  error: Error;
  retry: () => void;
}) {
  return <LoadError title="We couldn’t load your study plan" retry={retry} />;
}
