import { z } from "zod";

export const RESOURCE_KINDS = ["notes", "pyq", "syllabus", "other"] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

export const RESOURCE_KIND_LABELS: Record<ResourceKind, string> = {
  notes: "Notes",
  pyq: "Past paper",
  syllabus: "Syllabus",
  other: "Other",
};

export const resourceDetailsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: "Give the resource a title." })
    .max(200, { error: "Title must be 200 characters or fewer." }),
  kind: z.enum(RESOURCE_KINDS, {
    error: "Choose what kind of resource this is.",
  }),
  subjectId: z
    .union([z.literal(""), z.uuid({ error: "Choose a valid subject." })])
    .optional()
    .transform((value) => (value ? value : null)),
});

export type ResourceDetailsInput = z.infer<typeof resourceDetailsSchema>;
