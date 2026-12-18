import { z } from "zod";

import {
  MAX_LABEL,
  MAX_MARKS,
  MAX_QUESTION_TEXT,
  MAX_QUESTIONS,
  MAX_SECTION,
  MAX_SESSION,
} from "@/lib/papers/extract";

/** Blank optional text becomes null. */
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullable()
    .transform((value) => value || null);

export const reviewedQuestionSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Every question needs a number, such as 11(a).")
    .max(MAX_LABEL, `Question numbers can be up to ${MAX_LABEL} characters.`),
  section: optionalText(MAX_SECTION, "Section names are too long."),
  pageNumber: z.number().int().min(1).max(5000).nullable(),
  text: z
    .string()
    .trim()
    .min(1, "A question is empty. Add its text or delete it.")
    .max(MAX_QUESTION_TEXT, "A question is too long."),
  marks: z
    .number()
    .positive("Marks must be more than 0.")
    .max(MAX_MARKS, `Marks can be at most ${MAX_MARKS}.`)
    .nullable(),
});

export const reviewedPaperSchema = z.object({
  year: z
    .number()
    .int("Enter the year as four digits, such as 2023.")
    .min(1950, "Enter a year from 1950 on.")
    .max(2100, "Enter a year before 2100.")
    .nullable(),
  session: optionalText(MAX_SESSION, "The session name is too long."),
  questions: z
    .array(reviewedQuestionSchema)
    .min(1, "Add at least one question.")
    .max(MAX_QUESTIONS, `A paper can have up to ${MAX_QUESTIONS} questions.`),
});

export type ReviewedPaper = z.infer<typeof reviewedPaperSchema>;
export type ReviewedQuestion = z.infer<typeof reviewedQuestionSchema>;
