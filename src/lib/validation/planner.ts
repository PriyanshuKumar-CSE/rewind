import { z } from "zod";

export const isoDateSchema = z.iso.date({ error: "Enter a valid date." });

/** An exam date, or empty to clear it. */
export const examDateSchema = z
  .union([z.literal(""), isoDateSchema])
  .transform((value) => (value ? value : null));

/** Hours per weekday as typed in the form (e.g. "1.5"), stored as minutes. */
const hoursField = z.coerce
  .number({ error: "Enter hours as a number." })
  .min(0, { error: "Hours can't be negative." })
  .max(16, { error: "At most 16 hours a day." })
  .transform((hours) => Math.round((hours * 60) / 5) * 5);

export const availabilitySchema = z.object({
  minutesByWeekday: z.array(hoursField).length(7),
  unavailableDates: z
    .array(isoDateSchema)
    .max(366, { error: "That's too many days off." }),
});

export type AvailabilityInput = z.infer<typeof availabilitySchema>;

export const topicStatusSchema = z.enum(["not_started", "learning", "done"]);
export const familiaritySchema = z.enum(["new", "some", "confident"]);

/** A study time the student sets for a topic, in minutes, or empty for ours. */
export const estimateOverrideSchema = z
  .union([
    z.literal(""),
    z.coerce
      .number({ error: "Enter minutes as a number." })
      .int({ error: "Enter whole minutes." })
      .min(5, { error: "At least 5 minutes." })
      .max(1200, { error: "At most 20 hours." }),
  ])
  .transform((value) => (value === "" ? null : value));

export const sessionStatusSchema = z.enum(["planned", "done", "skipped"]);
