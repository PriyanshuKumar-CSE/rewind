"use server";

import {
  createPeriod,
  createSubject,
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
  validationError,
} from "@/lib/form-state";
import { runMutation } from "@/lib/run-mutation";
import {
  idSchema,
  periodSchema,
  subjectSchema,
} from "@/lib/validation/academic";

const SUBJECT_FIELDS = ["name", "code", "description", "periodId"] as const;
const PERIOD_FIELDS = ["name", "startsOn", "endsOn"] as const;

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
    return runMutation(
      () => updateSubject(id, parsed.data),
      "Subject updated.",
      values,
    );
  }
  return runMutation(
    () => createSubject(parsed.data),
    "Subject created.",
    values,
  );
}

export async function archiveSubject(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = parseId(formData);
  if (!id) return errorState("This subject no longer exists.");
  const archive = formData.get("archive") === "true";
  return runMutation(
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
  return runMutation(() => deleteSubject(id), "Subject deleted.");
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
    return runMutation(
      () => updatePeriod(id, parsed.data),
      "Semester updated.",
      values,
    );
  }
  return runMutation(
    () => createPeriod(parsed.data),
    "Semester created.",
    values,
  );
}

export async function removePeriod(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = parseId(formData);
  if (!id) return errorState("This semester no longer exists.");
  return runMutation(
    () => deletePeriod(id),
    "Semester deleted. Its subjects were kept.",
  );
}
