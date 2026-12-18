import { z } from "zod";

/** Empty or whitespace-only form fields become undefined. */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} must be ${max} characters or fewer.` })
    .optional()
    .transform((value) => (value ? value : undefined));

const isoDate = z.iso.date({ error: "Enter a valid date." });

const optionalDate = z
  .union([z.literal(""), isoDate])
  .optional()
  .transform((value) => (value ? value : undefined));

export const periodSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, { error: "Give the semester a name, e.g. “Semester 5”." })
      .max(80, { error: "Name must be 80 characters or fewer." }),
    startsOn: optionalDate,
    endsOn: optionalDate,
  })
  .refine(
    ({ startsOn, endsOn }) => !startsOn || !endsOn || endsOn >= startsOn,
    {
      error: "The end date must be on or after the start date.",
      path: ["endsOn"],
    },
  );

export type PeriodInput = z.infer<typeof periodSchema>;

export const subjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Give the subject a name, e.g. “Database Systems”." })
    .max(120, { error: "Name must be 120 characters or fewer." }),
  code: optionalText(30, "Code"),
  description: optionalText(2000, "Description"),
  periodId: z
    .union([z.literal(""), z.uuid({ error: "Choose a valid semester." })])
    .optional()
    .transform((value) => (value ? value : null)),
});

export type SubjectInput = z.infer<typeof subjectSchema>;

export const idSchema = z.uuid({ error: "Invalid id." });
