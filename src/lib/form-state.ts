import type { z } from "zod";

/** Result of a form Server Action, consumed with useActionState. */
export type FormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string[]>;
  /** Submitted values (never passwords), so a failed form keeps user input. */
  values?: Record<string, string | undefined>;
  /** Changes on every submission so clients can react to repeated results. */
  submittedAt?: number;
};

export const initialFormState: FormState = { status: "idle" };

/** Reads named string fields from FormData; missing fields are undefined. */
export function readFields<K extends string>(
  formData: FormData,
  keys: readonly K[],
): Record<K, string | undefined> {
  const out = {} as Record<K, string | undefined>;
  for (const key of keys) {
    const value = formData.get(key);
    out[key] = typeof value === "string" ? value : undefined;
  }
  return out;
}

export function validationError(
  error: z.ZodError,
  values?: FormState["values"],
): FormState {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return {
    status: "error",
    message: "Please fix the highlighted fields.",
    fieldErrors,
    values,
    submittedAt: Date.now(),
  };
}

export function errorState(
  message: string,
  values?: FormState["values"],
): FormState {
  return { status: "error", message, values, submittedAt: Date.now() };
}

export function successState(message: string): FormState {
  return { status: "success", message, submittedAt: Date.now() };
}
