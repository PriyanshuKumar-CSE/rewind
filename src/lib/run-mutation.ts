import "server-only";

import { refresh } from "next/cache";

import { DataError } from "@/lib/data/errors";
import { errorState, type FormState, successState } from "@/lib/form-state";

/**
 * Runs a Server Action mutation: turns expected data errors into a form
 * error (keeping the submitted values) and refreshes the page on success.
 */
export async function runMutation(
  work: () => Promise<void>,
  success: string,
  values?: FormState["values"],
): Promise<FormState> {
  try {
    await work();
  } catch (error) {
    if (error instanceof DataError) return errorState(error.message, values);
    throw error;
  }
  refresh();
  return successState(success);
}
