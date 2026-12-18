"use server";

import { refresh } from "next/cache";

import {
  createPeriod,
  createSubject,
  DataError,
  deletePeriod,
  deleteSubject,
  setSubjectArchived,
  updatePeriod,
  updateSubject,
} from "@/lib/data/academic";
import {
  errorState,
  type FormState,
  readFields,
  successState,
  validationError,
} from "@/lib/form-state";
import {
  idSchema,
  periodSchema,
  subjectSchema,
} from "@/lib/validation/academic";

const SUBJECT_FIELDS = ["name", "code", "description", "periodId"] as const;
const PERIOD_FIELDS = ["name", "startsOn", "endsOn"] as const;

/** Runs a mutation, converting known data errors into form errors. */
async function run(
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

function parseId(formData: FormData): string | null {
  const parsed = idSchema.safeParse(formData.get("id"));
  return parsed.success ? parsed.data : null;
}

export async function saveSubject(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = readFields(formData, SUBJECT_FIELDS);
  const parsed = subjectSchema.safeParse(values);
  if (!parsed.success) return validationError(parsed.error, values);

  const rawId = formData.get("id");
  if (rawId) {
    const id = parseId(formData);
    if (!id) return errorState("This subject no longer exists.");
    return run(
      () => updateSubject(id, parsed.data),
      "Subject updated.",
      values,
    );
  }
  return run(() => createSubject(parsed.data), "Subject created.", values);
}

export async function archiveSubject(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = parseId(formData);
  if (!id) return errorState("This subject no longer exists.");
  const archive = formData.get("archive") === "true";
  return run(
    () => setSubjectArchived(id, archive),
    archive ? "Subject archived." : "Subject restored.",
  );
}

export async function removeSubject(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = parseId(formData);
  if (!id) return errorState("This subject no longer exists.");
  return run(() => deleteSubject(id), "Subject deleted.");
}

export async function savePeriod(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = readFields(formData, PERIOD_FIELDS);
  const parsed = periodSchema.safeParse(values);
  if (!parsed.success) return validationError(parsed.error, values);

  const rawId = formData.get("id");
  if (rawId) {
    const id = parseId(formData);
    if (!id) return errorState("This semester no longer exists.");
    return run(
      () => updatePeriod(id, parsed.data),
      "Semester updated.",
      values,
    );
  }
  return run(() => createPeriod(parsed.data), "Semester created.", values);
}

export async function removePeriod(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = parseId(formData);
  if (!id) return errorState("This semester no longer exists.");
  return run(
    () => deletePeriod(id),
    "Semester deleted. Its subjects were kept.",
  );
}
