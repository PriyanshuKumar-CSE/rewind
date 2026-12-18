import { describe, expect, it } from "vitest";

import { buildPlan, type PlanInput, type PlanTask } from "./schedule";

// 2027-01-04 is a Monday.
const MONDAY = "2027-01-04";
const EVERY_DAY = (minutes: number) => Array<number>(7).fill(minutes);

const task = (
  topicId: string,
  minutes: number,
  extra: Partial<PlanTask> = {},
): PlanTask => ({
  topicId,
  subjectId: "dbms",
  minutes,
  priority: 0,
  order: Number(topicId.replace(/\D/g, "")) || 0,
  ...extra,
});

const input = (overrides: Partial<PlanInput>): PlanInput => ({
  today: MONDAY,
  minutesByWeekday: EVERY_DAY(120),
  unavailableDates: [],
  subjects: [{ id: "dbms", examDate: "2027-01-11" }],
  tasks: [],
  booked: [],
  ...overrides,
});

const summary = (plan: ReturnType<typeof buildPlan>) =>
  plan.sessions.map(
    (s) => `${s.date.slice(8)} ${s.topicId ?? s.kind} ${s.minutes}`,
  );

describe("buildPlan", () => {
  it("studies topics in syllabus order and revises just before the exam", () => {
    const plan = buildPlan(
      input({ tasks: [task("t2", 60), task("t1", 150), task("t3", 40)] }),
    );
    expect(summary(plan)).toEqual([
      "04 t1 90",
      "04 t2 30",
      "05 t1 60",
      "05 t2 30",
      "05 t3 30",
      "06 t3 10",
      "09 revision 25",
      "10 revision 25",
    ]);
    expect(plan.outcomes[0]).toMatchObject({
      neededMinutes: 250,
      revisionMinutes: 50,
      plannedMinutes: 300,
      unplanned: [],
    });
  });

  it("never schedules on the exam day, days off or days with no time", () => {
    const plan = buildPlan(
      input({
        minutesByWeekday: [60, 0, 60, 60, 60, 60, 60],
        unavailableDates: ["2027-01-06"],
        tasks: [task("t1", 200)],
      }),
    );
    const dates = new Set(plan.sessions.map((s) => s.date));
    expect(dates.has("2027-01-05")).toBe(false); // Tuesday: no time
    expect(dates.has("2027-01-06")).toBe(false); // day off
    expect(dates.has("2027-01-11")).toBe(false); // exam day
    for (const date of dates) {
      const used = plan.sessions
        .filter((s) => s.date === date)
        .reduce((sum, s) => sum + s.minutes, 0);
      expect(used).toBeLessThanOrEqual(60);
    }
  });

  it("leaves out the least important topics when time runs short, and says so", () => {
    const plan = buildPlan(
      input({
        subjects: [{ id: "dbms", examDate: "2027-01-07" }],
        minutesByWeekday: EVERY_DAY(60),
        tasks: [
          task("t1", 60, { priority: 0.9 }),
          task("t2", 60, { priority: 0.1 }),
          task("t3", 60, { priority: 0.5 }),
        ],
      }),
    );
    const outcome = plan.outcomes[0];
    expect(outcome.availableMinutes).toBe(180);
    // 35 min go to revision, leaving room for the two most asked topics.
    expect(outcome.revisionMinutes).toBe(35);
    expect(outcome.unplanned).toEqual([{ topicId: "t2", minutes: 60 }]);
    expect(new Set(plan.sessions.map((s) => s.topicId))).toEqual(
      new Set(["t1", "t3", null]),
    );
  });

  it("plans earlier exams first and shares the days fairly", () => {
    const plan = buildPlan(
      input({
        subjects: [
          { id: "os", examDate: "2027-01-08" },
          { id: "dbms", examDate: "2027-01-06" },
        ],
        minutesByWeekday: EVERY_DAY(60),
        tasks: [task("d1", 60), task("o1", 60, { subjectId: "os" })],
      }),
    );
    expect(plan.outcomes.map((o) => o.subjectId)).toEqual(["dbms", "os"]);
    expect(plan.outcomes.every((o) => o.unplanned.length === 0)).toBe(true);
    const dbms = plan.sessions.filter((s) => s.subjectId === "dbms");
    expect(Math.max(...dbms.map((s) => Number(s.date.slice(8))))).toBeLessThan(
      6,
    );
  });

  it("counts sessions the student kept, and fits around them", () => {
    const plan = buildPlan(
      input({
        minutesByWeekday: EVERY_DAY(60),
        tasks: [task("t1", 90)],
        booked: [{ date: MONDAY, minutes: 45, topicId: "t1" }],
      }),
    );
    const study = plan.sessions.filter((s) => s.kind === "study");
    expect(study.reduce((sum, s) => sum + s.minutes, 0)).toBe(45);
    // Monday's 15 free minutes are too short for a block, so it moves on.
    expect(study[0]).toMatchObject({
      date: "2027-01-05",
      minutes: 45,
      position: 1,
    });
  });

  it("reports subjects with work left but no exam date", () => {
    const plan = buildPlan(
      input({
        subjects: [{ id: "dbms", examDate: null }],
        tasks: [task("t1", 60)],
      }),
    );
    expect(plan.sessions).toEqual([]);
    expect(plan.undated).toEqual(["dbms"]);
  });

  it("still plans revision when every topic is done", () => {
    const plan = buildPlan(input({ tasks: [] }));
    expect(plan.sessions.map((s) => s.kind)).toEqual(["revision", "revision"]);
    expect(plan.outcomes[0].plannedMinutes).toBe(60);
  });

  it("keeps revision steady as topics get done", () => {
    const subjects = [
      { id: "dbms", examDate: "2027-01-11", totalMinutes: 600 },
    ];
    const before = buildPlan(
      input({ subjects, tasks: [task("t1", 300), task("t2", 300)] }),
    );
    const after = buildPlan(input({ subjects, tasks: [task("t2", 300)] }));
    expect(before.outcomes[0].revisionMinutes).toBe(120);
    expect(after.outcomes[0].revisionMinutes).toBe(120);
  });

  it("counts revision already done or moved towards the revision time", () => {
    const plan = buildPlan(
      input({
        tasks: [],
        booked: [
          {
            date: "2027-01-09",
            minutes: 60,
            topicId: null,
            revisionFor: "dbms",
          },
        ],
      }),
    );
    expect(plan.sessions.filter((s) => s.kind === "revision")).toEqual([]);
  });
});
