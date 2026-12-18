"use server";

import { refresh } from "next/cache";

import { DataError } from "@/lib/data/errors";
import { correctPageText } from "@/lib/data/resources";
import { saveExamPaper, setQuestionTopic } from "@/lib/data/papers";
import { errorState, type FormState, readFields } from "@/lib/form-state";
import { runMutation } from "@/lib/run-mutation";
import { idSchema } from "@/lib/validation/academic";
import { reviewedPaperSchema } from "@/lib/validation/papers";
import { MAX_PAGE_CHARS } from "@/lib/resources/extract";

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

/** Saves a student's correction of one page's extracted text. */
export async function correctPage(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = readFields(formData, [
    "resourceId",
    "pageNumber",
    "content",
  ] as const);
  const resourceId = idSchema.safeParse(values.resourceId);
  const pageNumber = Number(values.pageNumber);
  if (!resourceId.success || !Number.isInteger(pageNumber) || pageNumber < 1) {
    return errorState("This page no longer exists.");
  }
  const content = (values.content ?? "").trim();
  if (!content) {
    return errorState("The text can't be empty.", values);
  }
  if (content.length > MAX_PAGE_CHARS) {
    return errorState(
      `A page can hold up to ${MAX_PAGE_CHARS.toLocaleString("en")} characters.`,
      values,
    );
  }
  return runMutation(
    () => correctPageText(resourceId.data, pageNumber, content),
    "Correction saved. Updating search…",
    values,
  );
}
