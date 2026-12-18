"use server";

import { getResourceText, saveSyllabus } from "@/lib/data/syllabus";
import { DataError } from "@/lib/data/errors";
import { errorState, type FormState, readFields } from "@/lib/form-state";
import { runMutation } from "@/lib/run-mutation";
import { parseOutline } from "@/lib/syllabus/parse";
import { idSchema } from "@/lib/validation/academic";

export async function saveSyllabusOutline(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = readFields(formData, ["subjectId", "outline"] as const);
  const subjectId = idSchema.safeParse(values.subjectId);
  if (!subjectId.success) return errorState("This subject no longer exists.");

  const parsed = parseOutline(values.outline ?? "");
  if (!parsed.ok) return errorState(parsed.error, values);

  return runMutation(
    () => saveSyllabus(subjectId.data, parsed.units),
    "Syllabus saved. Matching topics to your files…",
    values,
  );
}

export type TextResult =
  { ok: true; text: string } | { ok: false; error: string };

/** The extracted text of an uploaded syllabus, to draft an outline from. */
export async function loadSyllabusText(
  resourceId: string,
): Promise<TextResult> {
  const id = idSchema.safeParse(resourceId);
  if (!id.success) return { ok: false, error: "Choose a syllabus file." };
  try {
    const text = await getResourceText(id.data);
    return text.trim()
      ? { ok: true, text }
      : { ok: false, error: "That file has no extracted text." };
  } catch (error) {
    if (error instanceof DataError) return { ok: false, error: error.message };
    throw error;
  }
}
