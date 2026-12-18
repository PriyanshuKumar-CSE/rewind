// Builds a feasible study schedule (PROJECT.md 3.12). Subjects are planned
// in exam order. For each, revision time is held back for the days just
// before the exam, then topics are placed from today forward. When the time
// doesn't stretch, the lowest-priority topics are the ones left out, and the
// result says so instead of silently over-filling days.

import { addDays, daysBetween, type IsoDate, weekdayIndex } from "./dates";

/** Longest block of one topic on one day. */
export const MAX_BLOCK = 90;
/** Shortest block worth scheduling, unless the whole topic is shorter. */
export const MIN_BLOCK = 20;
/** Share of a subject's study time added for revision before the exam. */
export const REVISION_SHARE = 0.2;
export const MIN_REVISION = 30;
export const MAX_REVISION = 240;
/** Revision is spread over at most this many days before the exam. */
export const REVISION_DAYS = 2;

export type PlanSubject = {
  id: string;
  examDate: IsoDate | null;
  /**
   * Study time of all the subject's topics, done or not. Revision is a share
   * of it, so it stays the same as topics get done. Defaults to the time
   * still needed.
   */
  totalMinutes?: number;
};

export type PlanTask = {
  topicId: string;
  subjectId: string;
  /** Time still needed. */
  minutes: number;
  /** 0 to 1; higher is kept first when time runs short. */
  priority: number;
  /** Syllabus order; topics are studied in this order. */
  order: number;
};

/** Sessions that stay as they are: done today, or moved by the student. */
export type BookedSession = {
  date: IsoDate;
  minutes: number;
  topicId: string | null;
  /** Booked revision counts towards its subject's revision time. */
  revisionFor?: string;
};

export type PlanInput = {
  today: IsoDate;
  /** Minutes available on each weekday, Monday first. */
  minutesByWeekday: number[];
  unavailableDates: IsoDate[];
  subjects: PlanSubject[];
  tasks: PlanTask[];
  booked: BookedSession[];
};

export type PlannedSession = {
  date: IsoDate;
  subjectId: string;
  topicId: string | null;
  minutes: number;
  kind: "study" | "revision";
  position: number;
};

export type SubjectOutcome = {
  subjectId: string;
  examDate: IsoDate;
  /** Study time the remaining topics need. */
  neededMinutes: number;
  revisionMinutes: number;
  /** Free time before the exam once earlier exams were planned. */
  availableMinutes: number;
  plannedMinutes: number;
  /** Topics that did not fit before the exam, lowest priority first. */
  unplanned: { topicId: string; minutes: number }[];
};

export type Plan = {
  sessions: PlannedSession[];
  outcomes: SubjectOutcome[];
  /** Subjects with topics left but no upcoming exam date. */
  undated: string[];
};

const roundTo5 = (minutes: number) => Math.round(minutes / 5) * 5;

export function buildPlan(input: PlanInput): Plan {
  const { today } = input;
  const unavailable = new Set(input.unavailableDates);
  const capacity = new Map<IsoDate, number>();
  const positions = new Map<IsoDate, number>();
  const capacityOn = (date: IsoDate) => {
    if (!capacity.has(date)) {
      const free = unavailable.has(date)
        ? 0
        : (input.minutesByWeekday[weekdayIndex(date)] ?? 0);
      capacity.set(date, free);
    }
    return capacity.get(date)!;
  };
  const take = (date: IsoDate, minutes: number) => {
    capacity.set(date, capacityOn(date) - minutes);
    const position = (positions.get(date) ?? 0) + 1;
    positions.set(date, position);
    return position;
  };

  // Booked sessions use up their day, and count towards their topic or
  // their subject's revision.
  const bookedByTopic = new Map<string, number>();
  const bookedRevision = new Map<string, number>();
  for (const session of input.booked) {
    if (daysBetween(today, session.date) < 0) continue;
    take(session.date, session.minutes);
    if (session.revisionFor) {
      bookedRevision.set(
        session.revisionFor,
        (bookedRevision.get(session.revisionFor) ?? 0) + session.minutes,
      );
    }
    if (session.topicId) {
      bookedByTopic.set(
        session.topicId,
        (bookedByTopic.get(session.topicId) ?? 0) + session.minutes,
      );
    }
  }

  const tasks = input.tasks
    .map((task) => ({
      ...task,
      minutes: Math.max(
        0,
        task.minutes - (bookedByTopic.get(task.topicId) ?? 0),
      ),
    }))
    .filter((task) => task.minutes > 0);

  const planned = input.subjects
    .filter(
      (s): s is PlanSubject & { examDate: IsoDate } =>
        s.examDate !== null && daysBetween(today, s.examDate) > 0,
    )
    .sort(
      (a, b) => daysBetween(b.examDate, a.examDate) || a.id.localeCompare(b.id),
    );
  const plannedIds = new Set(planned.map((s) => s.id));
  const undated = [
    ...new Set(
      tasks.filter((t) => !plannedIds.has(t.subjectId)).map((t) => t.subjectId),
    ),
  ];

  const sessions: PlannedSession[] = [];
  const outcomes: SubjectOutcome[] = [];

  for (const subject of planned) {
    const lastDay = addDays(subject.examDate, -1);
    const days: IsoDate[] = [];
    for (let d = today; daysBetween(d, lastDay) >= 0; d = addDays(d, 1))
      days.push(d);
    const subjectTasks = tasks.filter((t) => t.subjectId === subject.id);
    const needed = subjectTasks.reduce((sum, t) => sum + t.minutes, 0);
    const available = days.reduce(
      (sum, d) => sum + Math.max(0, capacityOn(d)),
      0,
    );

    // 1. Hold back revision time on the days just before the exam.
    const base = subject.totalMinutes ?? needed;
    const revisionMinutes =
      base > 0
        ? Math.min(
            MAX_REVISION,
            Math.max(MIN_REVISION, roundTo5(base * REVISION_SHARE)),
          )
        : MIN_REVISION * 2;
    let revisionLeft = Math.max(
      0,
      revisionMinutes - (bookedRevision.get(subject.id) ?? 0),
    );
    const revisionDays = days.slice(-REVISION_DAYS).reverse();
    let revisionPlanned = 0;
    for (const date of revisionDays) {
      // Leave room for the first share of revision on the other day too.
      const share =
        revisionDays.length > 1 && date === revisionDays[0]
          ? Math.ceil(revisionLeft / 10) * 5
          : revisionLeft;
      const minutes = Math.min(capacityOn(date), share);
      if (minutes < 15) continue;
      sessions.push({
        date,
        subjectId: subject.id,
        topicId: null,
        minutes,
        kind: "revision",
        position: take(date, minutes),
      });
      revisionLeft -= minutes;
      revisionPlanned += minutes;
    }

    // 2. Choose the topics that fit, most important first.
    let room = days.reduce((sum, d) => sum + Math.max(0, capacityOn(d)), 0);
    const chosen = new Set<string>();
    const byPriority = [...subjectTasks].sort(
      (a, b) => b.priority - a.priority || a.order - b.order,
    );
    for (const task of byPriority) {
      if (task.minutes <= room) {
        chosen.add(task.topicId);
        room -= task.minutes;
      }
    }

    // 3. Place the chosen topics in syllabus order, from today forward.
    let studyPlanned = 0;
    const leftOver = new Map<string, number>();
    for (const task of [...subjectTasks].sort((a, b) => a.order - b.order)) {
      if (!chosen.has(task.topicId)) continue;
      let left = task.minutes;
      for (const date of days) {
        if (left <= 0) break;
        const free = capacityOn(date);
        if (free < Math.min(MIN_BLOCK, left)) continue;
        let minutes = Math.min(free, MAX_BLOCK, left);
        // Avoid a tiny tail on the next day when today can absorb it.
        if (left - minutes > 0 && left - minutes < MIN_BLOCK && free >= left) {
          minutes = left;
        }
        sessions.push({
          date,
          subjectId: subject.id,
          topicId: task.topicId,
          minutes,
          kind: "study",
          position: take(date, minutes),
        });
        left -= minutes;
        studyPlanned += minutes;
      }
      if (left > 0) leftOver.set(task.topicId, left);
    }

    const unplanned = [
      ...byPriority
        .filter((t) => !chosen.has(t.topicId))
        .map((t) => ({ topicId: t.topicId, minutes: t.minutes })),
      ...[...leftOver].map(([topicId, minutes]) => ({ topicId, minutes })),
    ];
    const priorityOf = new Map(
      subjectTasks.map((t) => [t.topicId, t.priority]),
    );
    unplanned.sort(
      (a, b) => priorityOf.get(a.topicId)! - priorityOf.get(b.topicId)!,
    );

    outcomes.push({
      subjectId: subject.id,
      examDate: subject.examDate,
      neededMinutes: needed,
      revisionMinutes,
      availableMinutes: available,
      plannedMinutes: studyPlanned + revisionPlanned,
      unplanned,
    });
  }

  // Within a day: study first, revision last; then number them in order.
  const kindOrder = { study: 0, revision: 1 };
  sessions.sort(
    (a, b) =>
      daysBetween(b.date, a.date) ||
      kindOrder[a.kind] - kindOrder[b.kind] ||
      a.position - b.position,
  );
  const booked = new Map<IsoDate, number>();
  for (const session of input.booked) {
    booked.set(session.date, (booked.get(session.date) ?? 0) + 1);
  }
  let previous: IsoDate | null = null;
  let position = 0;
  for (const session of sessions) {
    if (session.date !== previous) {
      previous = session.date;
      position = booked.get(session.date) ?? 0;
    }
    session.position = ++position;
  }
  return { sessions, outcomes, undated };
}
