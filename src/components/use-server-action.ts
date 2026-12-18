"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import type { FormState } from "@/lib/form-state";

/**
 * Runs a Server Action that returns a FormState outside a form (a button, a
 * select) and reports the result as a toast.
 */
export function useServerAction() {
  const [pending, startTransition] = useTransition();
  const run = (
    action: () => Promise<FormState>,
    {
      quiet = false,
      onSuccess,
    }: { quiet?: boolean; onSuccess?: () => void } = {},
  ) =>
    startTransition(async () => {
      const result = await action();
      if (result.status === "success") {
        if (!quiet && result.message) toast.success(result.message);
        onSuccess?.();
      } else {
        toast.error(result.message ?? "Something went wrong. Try again.");
      }
    });
  return [pending, run] as const;
}
