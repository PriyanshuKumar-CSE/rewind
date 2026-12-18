import { CircleAlert, CircleCheck } from "lucide-react";

import type { FormState } from "@/lib/form-state";
import { cn } from "@/lib/utils";

/** Form-level status message, announced to screen readers. */
export function FormMessage({
  state,
  className,
}: {
  state: FormState;
  className?: string;
}) {
  if (state.status === "idle" || !state.message) return null;
  const isError = state.status === "error";
  const Icon = isError ? CircleAlert : CircleCheck;
  return (
    <p
      role={isError ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2 text-sm",
        isError
          ? "border-destructive/30 bg-destructive/5 text-destructive"
          : "border-success/30 bg-success/5 text-foreground",
        className,
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      {state.message}
    </p>
  );
}

/** Errors for one field, in the shape FieldError expects. */
export function fieldErrors(state: FormState, field: string) {
  return state.fieldErrors?.[field]?.map((message) => ({ message }));
}
