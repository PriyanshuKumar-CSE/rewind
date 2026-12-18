"use server";

import { refresh } from "next/cache";

import { DataError } from "@/lib/data/errors";
import { saveExamPaper, setQuestionTopic } from "@/lib/data/papers";
import { errorState, type FormState, readFields } from "@/lib/form-state";
import { runMutation } from "@/lib/run-mutation";
import { idSchema } from "@/lib/validation/academic";
import { reviewedPaperSchema } from "@/lib/validation/papers";

/** Saves the reviewed questions, sent as JSON from the question editor. */
export async function saveReviewedPaper(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = readFields(formData, ["resourceId", "paper"] as const);
  const resourceId = idSchema.safeParse(values.resourceId);
  if (!resourceId.success) return errorState("This file no longer exists.");

  let json: unknown;
  try {
    json = JSON.parse(values.paper ?? "");
  } catch {
    return errorState("The questions couldn't be read. Try saving again.");
  }
  const parsed = reviewedPaperSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const [field, index] = issue.path;
    const where =
      field === "questions" && typeof index === "number"
        ? `Question ${index + 1}: `
        : "";
    return errorState(`${where}${issue.message}`);
  }

  const count = parsed.data.questions.length;
  return runMutation(
    () => saveExamPaper(resourceId.data, parsed.data),
    `${count} ${count === 1 ? "question" : "questions"} saved. Matching them to topics…`,
  );
}

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Sets a question's topic by hand; an empty topic restores the automatic match. */
export async function changeQuestionTopic(
  questionId: string,
  topicId: string,
): Promise<ActionResult> {
  const question = idSchema.safeParse(questionId);
  const topic = topicId ? idSchema.safeParse(topicId) : null;
  if (!question.success || (topic && !topic.success)) {
    return { ok: false, error: "That question or topic no longer exists." };
  }
  try {
    await setQuestionTopic(question.data, topic?.data ?? null);
  } catch (error) {
    if (error instanceof DataError) return { ok: false, error: error.message };
    throw error;
  }
  refresh();
  return { ok: true };
}
