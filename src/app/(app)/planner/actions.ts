"use server";

import {
  moveSession,
  refreshPlanIfAny,
  saveStudySettings,
  savePlan,
  setExamDate,
  setSessionStatus,
  type TopicPatch,
  updateTopic,
} from "@/lib/data/planner";
import { errorState, type FormState, validationError } from "@/lib/form-state";
import { formatMinutes } from "@/lib/planner/dates";
import { runMutation } from "@/lib/run-mutation";
import { getToday } from "@/lib/today";
import { idSchema } from "@/lib/validation/academic";
import {
  availabilitySchema,
  estimateOverrideSchema,
  examDateSchema,
  familiaritySchema,
  isoDateSchema,
  sessionStatusSchema,
  topicStatusSchema,
} from "@/lib/validation/planner";

export async function saveExamDate(
  subjectId: string,
  value: string,
): Promise<FormState> {
  const id = idSchema.safeParse(subjectId);
  if (!id.success) return errorState("This subject no longer exists.");
  const date = examDateSchema.safeParse(value);
  if (!date.success) return errorState("Enter a valid date.");
  const today = await getToday();
  return runMutation(
    async () => {
      await setExamDate(id.data, date.data);
      await refreshPlanIfAny(today);
    },
    date.data ? "Exam date saved." : "Exam date cleared.",
  );
}

export async function saveAvailability(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = {
    minutesByWeekday: formData.getAll("hours").map(String),
    unavailableDates: formData
      .getAll("dayOff")
      .map(String)
      .filter((d) => d !== ""),
  };
  const parsed = availabilitySchema.safeParse(values);
  if (!parsed.success) return validationError(parsed.error);
  if (parsed.data.minutesByWeekday.every((m) => m === 0)) {
    return errorState("Give yourself some study time on at least one day.");
  }
  const today = await getToday();
  return runMutation(async () => {
    await saveStudySettings(parsed.data);
    await refreshPlanIfAny(today);
  }, "Study time saved.");
}

export async function makePlan(): Promise<FormState> {
  const today = await getToday();
  let planned = 0;
  const result = await runMutation(async () => {
    const plan = await savePlan(today);
    planned = plan.sessions.reduce((sum, s) => sum + s.minutes, 0);
  }, "Plan updated.");
  if (result.status === "success" && planned > 0) {
    result.message = `Plan updated: ${formatMinutes(planned)} of study scheduled.`;
  }
  return result;
}

export async function markSession(
  sessionId: string,
  status: string,
): Promise<FormState> {
  const id = idSchema.safeParse(sessionId);
  const next = sessionStatusSchema.safeParse(status);
  if (!id.success || !next.success) {
    return errorState("This session no longer exists.");
  }
  const message = {
    done: "Nice work. Session done.",
    skipped: "Session skipped. Update your plan to fit it in later.",
    planned: "Session restored.",
  }[next.data];
  return runMutation(() => setSessionStatus(id.data, next.data), message);
}

export async function rescheduleSession(
  sessionId: string,
  date: string,
): Promise<FormState> {
  const id = idSchema.safeParse(sessionId);
  if (!id.success) return errorState("This session no longer exists.");
  const parsed = isoDateSchema.safeParse(date);
  if (!parsed.success) return errorState("Choose a valid day.");
  const today = await getToday();
  if (parsed.data < today) return errorState("Choose today or a later day.");
  return runMutation(
    () => moveSession(id.data, parsed.data),
    "Session moved. It stays put when the plan updates.",
  );
}

export async function changeTopic(
  topicId: string,
  patch: { status?: string; familiarity?: string; estimate?: string },
): Promise<FormState> {
  const id = idSchema.safeParse(topicId);
  if (!id.success) return errorState("This topic no longer exists.");

  const update: TopicPatch = {};
  if (patch.status !== undefined) {
    const status = topicStatusSchema.safeParse(patch.status);
    if (!status.success) return errorState("Choose a valid status.");
    update.status = status.data;
  }
  if (patch.familiarity !== undefined) {
    if (patch.familiarity === "") update.familiarity = null;
    else {
      const familiarity = familiaritySchema.safeParse(patch.familiarity);
      if (!familiarity.success)
        return errorState("Choose how well you know it.");
      update.familiarity = familiarity.data;
    }
  }
  if (patch.estimate !== undefined) {
    const estimate = estimateOverrideSchema.safeParse(patch.estimate);
    if (!estimate.success) {
      return errorState(estimate.error.issues[0]?.message ?? "Enter minutes.");
    }
    update.estimateMinutes = estimate.data;
  }

  const today = await getToday();
  const message =
    update.status === "done"
      ? "Marked done. Its planned sessions are cleared."
      : "Topic updated.";
  return runMutation(() => updateTopic(id.data, update, today), message);
}
