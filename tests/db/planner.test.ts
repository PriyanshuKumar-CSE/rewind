// Study planner: settings, topic progress and replacing planned sessions.
import { beforeAll, describe, expect, it } from "vitest";

import { signedInUser, type TestUser } from "./helpers";

async function subjectWithTopics(user: TestUser) {
  const { data: subject } = await user.client
    .from("subjects")
    .insert({ name: "DBMS", exam_date: "2027-01-20" })
    .select("id")
    .single();
  await user.client.rpc("save_syllabus", {
    target_subject: subject!.id,
    units: [{ title: "Unit 1", topics: ["Keys", "Joins"] }],
  });
  const { data: topics } = await user.client
    .from("syllabus_topics")
    .select("id, title")
    .eq("subject_id", subject!.id)
    .order("position");
  return { subjectId: subject!.id, topicIds: topics!.map((t) => t.id) };
}

describe("study settings", () => {
  it("has sensible defaults and stays private", async () => {
    const [alice, bob] = await Promise.all([signedInUser(), signedInUser()]);
    const { error } = await alice.client.from("study_settings").insert({});
    expect(error).toBeNull();
    const { data } = await alice.client
      .from("study_settings")
      .select("minutes_by_weekday, unavailable_dates")
      .single();
    expect(data).toEqual({
      minutes_by_weekday: [90, 90, 90, 90, 90, 180, 180],
      unavailable_dates: [],
    });
    const { data: seen } = await bob.client.from("study_settings").select("*");
    expect(seen).toEqual([]);
  });

  it("rejects a week that isn't seven days of up to 16 hours", async () => {
    const carol = await signedInUser();
    const short = await carol.client
      .from("study_settings")
      .insert({ minutes_by_weekday: [60, 60] });
    expect(short.error).not.toBeNull();
    const long = await carol.client
      .from("study_settings")
      .insert({ minutes_by_weekday: [60, 60, 60, 60, 60, 60, 1000] });
    expect(long.error).not.toBeNull();
  });
});

describe("topic progress", () => {
  it("defaults to not started and accepts only known values", async () => {
    const alice = await signedInUser();
    const { topicIds } = await subjectWithTopics(alice);
    const { data } = await alice.client
      .from("syllabus_topics")
      .select("status, familiarity, estimate_minutes")
      .eq("id", topicIds[0])
      .single();
    expect(data).toEqual({
      status: "not_started",
      familiarity: null,
      estimate_minutes: null,
    });
    const bad = await alice.client
      .from("syllabus_topics")
      .update({ status: "finished" })
      .eq("id", topicIds[0]);
    expect(bad.error).not.toBeNull();
  });
});

describe("replace_planned_sessions", () => {
  let alice: TestUser;
  let subjectId: string;
  let topicIds: string[];

  beforeAll(async () => {
    alice = await signedInUser();
    ({ subjectId, topicIds } = await subjectWithTopics(alice));
    const { error } = await alice.client.from("study_sessions").insert(
      [
        // Kept: in the past, done, skipped, or pinned by the student.
        {
          subject_id: subjectId,
          topic_id: topicIds[0],
          study_date: "2027-01-01",
          minutes: 30,
          kind: "study",
        },
        {
          subject_id: subjectId,
          topic_id: topicIds[0],
          study_date: "2027-01-05",
          minutes: 30,
          kind: "study",
          status: "done",
        },
        {
          subject_id: subjectId,
          topic_id: topicIds[1],
          study_date: "2027-01-06",
          minutes: 30,
          kind: "study",
          status: "skipped",
        },
        {
          subject_id: subjectId,
          topic_id: topicIds[1],
          study_date: "2027-01-07",
          minutes: 45,
          kind: "study",
          pinned: true,
        },
        // Replaced: planned automatically from the start date on.
        {
          subject_id: subjectId,
          topic_id: topicIds[1],
          study_date: "2027-01-08",
          minutes: 50,
          kind: "study",
        },
        {
          subject_id: subjectId,
          study_date: "2027-01-19",
          minutes: 60,
          kind: "revision",
        },
      ],
      // Rows differ in which columns they set; let the rest default.
      { defaultToNull: false },
    );
    expect(error).toBeNull();
  });

  it("swaps only automatic future sessions for the new plan", async () => {
    const { error } = await alice.client.rpc("replace_planned_sessions", {
      from_date: "2027-01-05",
      sessions: [
        {
          subject_id: subjectId,
          topic_id: topicIds[1],
          study_date: "2027-01-09",
          minutes: 40,
          kind: "study",
          position: 1,
        },
        {
          subject_id: subjectId,
          topic_id: null,
          study_date: "2027-01-19",
          minutes: 30,
          kind: "revision",
          position: 1,
        },
      ],
    });
    expect(error).toBeNull();
    const { data } = await alice.client
      .from("study_sessions")
      .select("study_date, minutes, status, pinned, kind")
      .order("study_date");
    expect(data).toEqual([
      {
        study_date: "2027-01-01",
        minutes: 30,
        status: "planned",
        pinned: false,
        kind: "study",
      },
      {
        study_date: "2027-01-05",
        minutes: 30,
        status: "done",
        pinned: false,
        kind: "study",
      },
      {
        study_date: "2027-01-06",
        minutes: 30,
        status: "skipped",
        pinned: false,
        kind: "study",
      },
      {
        study_date: "2027-01-07",
        minutes: 45,
        status: "planned",
        pinned: true,
        kind: "study",
      },
      {
        study_date: "2027-01-09",
        minutes: 40,
        status: "planned",
        pinned: false,
        kind: "study",
      },
      {
        study_date: "2027-01-19",
        minutes: 30,
        status: "planned",
        pinned: false,
        kind: "revision",
      },
    ]);
  });

  it("requires a topic for study sessions", async () => {
    const { error } = await alice.client.rpc("replace_planned_sessions", {
      from_date: "2027-01-05",
      sessions: [
        {
          subject_id: subjectId,
          topic_id: null,
          study_date: "2027-01-09",
          minutes: 40,
          kind: "study",
        },
      ],
    });
    expect(error).not.toBeNull();
  });

  it("keeps other students out", async () => {
    const bob = await signedInUser();
    const { error } = await bob.client.from("study_sessions").insert({
      subject_id: subjectId,
      topic_id: topicIds[0],
      study_date: "2027-01-10",
      minutes: 30,
      kind: "study",
    });
    expect(error).not.toBeNull();
    const { data } = await bob.client.from("study_sessions").select("id");
    expect(data).toEqual([]);
    // Bob's replace touches only Bob's (non-existent) sessions.
    await bob.client.rpc("replace_planned_sessions", {
      from_date: "2000-01-01",
      sessions: [],
    });
    const { data: still } = await alice.client
      .from("study_sessions")
      .select("id");
    expect(still).toHaveLength(6);
  });

  it("removes a topic's sessions when the topic leaves the syllabus", async () => {
    await alice.client.rpc("save_syllabus", {
      target_subject: subjectId,
      units: [{ title: "Unit 1", topics: ["Keys"] }],
    });
    const { data } = await alice.client
      .from("study_sessions")
      .select("topic_id")
      .not("topic_id", "is", null);
    expect(new Set(data!.map((s) => s.topic_id))).toEqual(
      new Set([topicIds[0]]),
    );
  });
});
