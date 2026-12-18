import "server-only";

import { requireUser } from "@/lib/auth";
import { listSubjects } from "@/lib/data/academic";
import { DataError, type DbError, fail as failIn } from "@/lib/data/errors";
import { getSubjectPapers } from "@/lib/data/papers";
import { getSyllabus } from "@/lib/data/syllabus";
import { addDays, daysBetween, type IsoDate } from "@/lib/planner/dates";
import {
  type Estimate,
  estimateTopic,
  type Familiarity,
  remainingMinutes,
  type TopicStatus,
} from "@/lib/planner/estimate";
import {
  type BookedSession,
  buildPlan,
  type Plan,
  type PlanTask,
} from "@/lib/planner/schedule";
import { createClient } from "@/lib/supabase/server";

// The study planner's data: availability, topics with their estimates, and
// planned sessions. Plans are computed by src/lib/planner/schedule.ts.

function fail(message: string, error: DbError): never {
  failIn("planner", message, error);
}

export type StudySettings = {
  minutesByWeekday: number[];
  unavailableDates: IsoDate[];
  /** False until the student has saved their availability once. */
  saved: boolean;
};

export const DEFAULT_SETTINGS: StudySettings = {
  minutesByWeekday: [90, 90, 90, 90, 90, 180, 180],
  unavailableDates: [],
  saved: false,
};

export type PlannerTopic = {
  id: string;
  title: string;
  unitTitle: string;
  subjectId: string;
  order: number;
  status: TopicStatus;
  familiarity: Familiarity | null;
  override: number | null;
  pages: number;
  priority: number | null;
  estimate: Estimate;
  studiedMinutes: number;
  remainingMinutes: number;
};

export type PlannerSubject = {
  id: string;
  name: string;
  examDate: IsoDate | null;
  topics: PlannerTopic[];
};

export type SessionStatus = "planned" | "done" | "skipped";

export type StudySession = {
  id: string;
  date: IsoDate;
  subjectId: string;
  subjectName: string;
  topicId: string | null;
  topicTitle: string | null;
  minutes: number;
  kind: "study" | "revision";
  status: SessionStatus;
  pinned: boolean;
  position: number;
};

export type Planner = {
  today: IsoDate;
  settings: StudySettings;
  subjects: PlannerSubject[];
  /** Sessions from two weeks ago on, in date order. */
  sessions: StudySession[];
  /** A plan computed now from the latest topics and availability. */
  fresh: Plan;
  /** True when the saved future plan differs from the fresh one. */
  outdated: boolean;
};

export async function getStudySettings(): Promise<StudySettings> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_settings")
    .select("minutes_by_weekday, unavailable_dates")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error) fail("Could not load your study time.", error);
  if (!data) return DEFAULT_SETTINGS;
  return {
    minutesByWeekday: data.minutes_by_weekday,
    unavailableDates: data.unavailable_dates,
    saved: true,
  };
}

export async function saveStudySettings(
  settings: Omit<StudySettings, "saved">,
): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("study_settings").upsert({
    owner_id: user.id,
    minutes_by_weekday: settings.minutesByWeekday,
    unavailable_dates: [...new Set(settings.unavailableDates)].sort(),
  });
  if (error) fail("Could not save your study time.", error);
}

export async function setExamDate(
  subjectId: string,
  examDate: IsoDate | null,
): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subjects")
    .update({ exam_date: examDate })
    .eq("owner_id", user.id)
    .eq("id", subjectId)
    .select("id");
  if (error) fail("Could not save the exam date.", error);
  if (data.length === 0) throw new DataError("This subject no longer exists.");
}

export type TopicPatch = {
  status?: TopicStatus;
  familiarity?: Familiarity | null;
  estimateMinutes?: number | null;
};

/**
 * Updates a topic's progress or estimate. A topic marked done gives up its
 * remaining automatically planned sessions.
 */
export async function updateTopic(
  topicId: string,
  patch: TopicPatch,
  today: IsoDate,
): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("syllabus_topics")
    .update({
      ...(patch.status !== undefined && {
        status: patch.status,
        status_changed_at: new Date().toISOString(),
      }),
      ...(patch.familiarity !== undefined && {
        familiarity: patch.familiarity,
      }),
      ...(patch.estimateMinutes !== undefined && {
        estimate_minutes: patch.estimateMinutes,
      }),
    })
    .eq("owner_id", user.id)
    .eq("id", topicId)
    .select("id");
  if (error) fail("Could not update the topic.", error);
  if (data.length === 0) throw new DataError("This topic no longer exists.");

  if (patch.status === "done") {
    const cleared = await supabase
      .from("study_sessions")
      .delete()
      .eq("owner_id", user.id)
      .eq("topic_id", topicId)
      .eq("status", "planned")
      .eq("pinned", false)
      .gte("study_date", today);
    if (cleared.error) fail("Could not update the plan.", cleared.error);
  }
}

async function loadSessions(from: IsoDate): Promise<StudySession[]> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_sessions")
    .select(
      "id, study_date, subject_id, topic_id, minutes, kind, status, pinned, position, subjects(name), syllabus_topics(title)",
    )
    .eq("owner_id", user.id)
    .gte("study_date", from)
    .order("study_date")
    .order("position");
  if (error) fail("Could not load your plan.", error);
  return data.map((row) => ({
    id: row.id,
    date: row.study_date,
    subjectId: row.subject_id,
    subjectName: row.subjects?.name ?? "",
    topicId: row.topic_id,
    topicTitle: row.syllabus_topics?.title ?? null,
    minutes: row.minutes,
    kind: row.kind as StudySession["kind"],
    status: row.status as SessionStatus,
    pinned: row.pinned,
    position: row.position,
  }));
}

async function studiedByTopic(): Promise<Map<string, number>> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_sessions")
    .select("topic_id, minutes")
    .eq("owner_id", user.id)
    .eq("status", "done")
    .not("topic_id", "is", null);
  if (error) fail("Could not load your progress.", error);
  const totals = new Map<string, number>();
  for (const row of data) {
    totals.set(row.topic_id!, (totals.get(row.topic_id!) ?? 0) + row.minutes);
  }
  return totals;
}

/** Every active subject with a syllabus, its topics and their estimates. */
export async function listPlannerSubjects(): Promise<PlannerSubject[]> {
  const [subjects, studied] = await Promise.all([
    listSubjects(),
    studiedByTopic(),
  ]);
  const active = subjects.filter((s) => !s.archivedAt);
  const details = await Promise.all(
    active.map(async (subject) => {
      const [units, papers] = await Promise.all([
        getSyllabus(subject.id),
        getSubjectPapers(subject.id),
      ]);
      return { subject, units, papers };
    }),
  );

  return details
    .filter(({ units }) => units.some((u) => u.topics.length > 0))
    .map(({ subject, units, papers }) => {
      const priorityOf = new Map(
        papers.analytics.topics.map((t) => [
          t.topicId,
          t.priority?.score ?? null,
        ]),
      );
      let order = 0;
      const topics = units.flatMap((unit) =>
        unit.topics.map((topic): PlannerTopic => {
          const priority = priorityOf.get(topic.id) ?? null;
          const estimate = estimateTopic({
            pages: topic.pages.length,
            familiarity: topic.familiarity,
            priority,
            override: topic.estimateMinutes,
          });
          const studiedMinutes = studied.get(topic.id) ?? 0;
          return {
            id: topic.id,
            title: topic.title,
            unitTitle: unit.title,
            subjectId: subject.id,
            order: order++,
            status: topic.status,
            familiarity: topic.familiarity,
            override: topic.estimateMinutes,
            pages: topic.pages.length,
            priority,
            estimate,
            studiedMinutes,
            remainingMinutes: remainingMinutes(
              estimate.minutes,
              topic.status,
              studiedMinutes,
            ),
          };
        }),
      );
      return {
        id: subject.id,
        name: subject.name,
        examDate: subject.examDate,
        topics,
      };
    });
}

function computePlan(
  today: IsoDate,
  settings: StudySettings,
  subjects: PlannerSubject[],
  sessions: StudySession[],
): Plan {
  const tasks: PlanTask[] = subjects.flatMap((subject) =>
    subject.topics
      .filter((topic) => topic.remainingMinutes > 0)
      .map((topic) => ({
        topicId: topic.id,
        subjectId: subject.id,
        minutes: topic.remainingMinutes,
        priority: topic.priority ?? 0,
        order: topic.order,
      })),
  );
  // Done sessions today use up today's time; moved sessions also count
  // towards their topic.
  const booked: BookedSession[] = sessions
    .filter((s) => daysBetween(today, s.date) >= 0)
    .filter((s) => s.status === "done" || (s.status === "planned" && s.pinned))
    .map((s) => ({
      date: s.date,
      minutes: s.minutes,
      // Done study is already in the topic's studied time.
      topicId: s.status === "planned" ? s.topicId : null,
      revisionFor: s.kind === "revision" ? s.subjectId : undefined,
    }));
  return buildPlan({
    today,
    minutesByWeekday: settings.minutesByWeekday,
    unavailableDates: settings.unavailableDates,
    subjects: subjects.map((s) => ({
      id: s.id,
      examDate: s.examDate,
      totalMinutes: s.topics.reduce((sum, t) => sum + t.estimate.minutes, 0),
    })),
    tasks,
    booked,
  });
}

const signature = (s: {
  date: IsoDate;
  topicId: string | null;
  subjectId: string;
  minutes: number;
  kind: string;
}) => `${s.date}|${s.subjectId}|${s.topicId}|${s.minutes}|${s.kind}`;

export async function getPlanner(today: IsoDate): Promise<Planner> {
  const [settings, subjects, sessions] = await Promise.all([
    getStudySettings(),
    listPlannerSubjects(),
    loadSessions(addDays(today, -14)),
  ]);
  const fresh = computePlan(today, settings, subjects, sessions);
  const savedAuto = sessions
    .filter(
      (s) =>
        daysBetween(today, s.date) >= 0 && s.status === "planned" && !s.pinned,
    )
    .map(signature)
    .sort();
  const freshAuto = fresh.sessions.map(signature).sort();
  const outdated =
    savedAuto.length !== freshAuto.length ||
    savedAuto.some((sig, i) => sig !== freshAuto[i]);
  return { today, settings, subjects, sessions, fresh, outdated };
}

/** Replaces the automatically planned future sessions with a fresh plan. */
export async function savePlan(today: IsoDate): Promise<Plan> {
  const { fresh } = await getPlanner(today);
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("replace_planned_sessions", {
    from_date: today,
    sessions: fresh.sessions.map((s) => ({
      subject_id: s.subjectId,
      topic_id: s.topicId,
      study_date: s.date,
      minutes: s.minutes,
      kind: s.kind,
      position: s.position,
    })),
  });
  if (error) fail("Could not save the plan.", error);

  // Missed sessions are now part of the new plan; stop showing them as due.
  const missed = await supabase
    .from("study_sessions")
    .update({ status: "skipped" })
    .eq("owner_id", user.id)
    .eq("status", "planned")
    .lt("study_date", today);
  if (missed.error) fail("Could not save the plan.", missed.error);
  return fresh;
}

/** Re-plans after a change, but only once the student has made a plan. */
export async function refreshPlanIfAny(today: IsoDate): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("study_sessions")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", user.id)
    .gte("study_date", today);
  if (error) fail("Could not update the plan.", error);
  if (count) await savePlan(today);
}

export async function setSessionStatus(
  sessionId: string,
  status: SessionStatus,
): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_sessions")
    .update({
      status,
      completed_at: status === "done" ? new Date().toISOString() : null,
    })
    .eq("owner_id", user.id)
    .eq("id", sessionId)
    .select("topic_id")
    .maybeSingle();
  if (error) fail("Could not update the session.", error);
  if (!data) throw new DataError("This session no longer exists.");
  // Studying a topic means it has been started.
  if (status === "done" && data.topic_id) {
    const started = await supabase
      .from("syllabus_topics")
      .update({
        status: "learning",
        status_changed_at: new Date().toISOString(),
      })
      .eq("owner_id", user.id)
      .eq("id", data.topic_id)
      .eq("status", "not_started");
    if (started.error) fail("Could not update the topic.", started.error);
  }
}

/** Moves a session to another day; moved sessions are kept on re-planning. */
export async function moveSession(
  sessionId: string,
  date: IsoDate,
): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("study_sessions")
    .update({ study_date: date, pinned: true, status: "planned" })
    .eq("owner_id", user.id)
    .eq("id", sessionId)
    .select("id");
  if (error) fail("Could not move the session.", error);
  if (data.length === 0) throw new DataError("This session no longer exists.");
}

export async function deleteSession(sessionId: string): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("study_sessions")
    .delete()
    .eq("owner_id", user.id)
    .eq("id", sessionId);
  if (error) fail("Could not remove the session.", error);
}
