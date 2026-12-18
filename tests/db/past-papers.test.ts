// Past papers: saving reviewed questions, topic matching and repeats.
import { beforeAll, describe, expect, it } from "vitest";

import { signedInUser, type TestUser } from "./helpers";

const DIMS = 384;

function vector(weights: Record<number, number>): string {
  const v = new Array<number>(DIMS).fill(0);
  for (const [axis, w] of Object.entries(weights)) v[Number(axis)] = w;
  const norm = Math.hypot(...v);
  return JSON.stringify(v.map((x) => x / norm));
}

async function createSubject(user: TestUser) {
  const { data, error } = await user.client
    .from("subjects")
    .insert({ name: "DBMS" })
    .select("id")
    .single();
  expect(error).toBeNull();
  return data!.id;
}

async function createResource(
  user: TestUser,
  subjectId: string | null,
  kind = "pyq",
) {
  const id = crypto.randomUUID();
  const { error } = await user.client.from("resources").insert({
    id,
    title: "Paper",
    kind,
    file_name: "paper.pdf",
    mime_type: "application/pdf",
    size_bytes: 100,
    content_sha256: crypto.randomUUID().replaceAll("-", "").repeat(2),
    storage_path: `${user.id}/${id}/paper.pdf`,
    status: "ready",
    subject_id: subjectId,
  });
  expect(error).toBeNull();
  return id;
}

type Question = {
  label: string;
  text: string;
  section?: string | null;
  page_number?: number | null;
  marks?: number | null;
};

async function savePaper(
  user: TestUser,
  resourceId: string,
  questions: Question[],
  year: number | null = 2024,
  session: string | null = "May",
) {
  return user.client.rpc("save_exam_paper", {
    target_resource: resourceId,
    paper_year: year as number,
    paper_session: session as string,
    questions,
  });
}

async function questionsOf(user: TestUser, resourceId: string) {
  const { data } = await user.client
    .from("exam_questions")
    .select("id, label, text, section, page_number, marks, position")
    .eq("resource_id", resourceId)
    .order("position");
  return data!;
}

describe("save_exam_paper", () => {
  let alice: TestUser;
  let bob: TestUser;
  let paper: string;

  beforeAll(async () => {
    [alice, bob] = await Promise.all([signedInUser(), signedInUser()]);
    paper = await createResource(alice, null);
  });

  it("saves the paper and its questions in order, keeping unknowns empty", async () => {
    const { error } = await savePaper(
      alice,
      paper,
      [
        {
          label: "1",
          text: " Define a key. ",
          section: "Part A",
          page_number: 1,
          marks: 2,
        },
        {
          label: "2(a)",
          text: "Explain BCNF.",
          section: null,
          page_number: null,
          marks: null,
        },
      ],
      null,
      " ",
    );
    expect(error).toBeNull();
    expect(await questionsOf(alice, paper)).toEqual([
      expect.objectContaining({
        label: "1",
        text: "Define a key.",
        section: "Part A",
        page_number: 1,
        marks: 2,
      }),
      expect.objectContaining({
        label: "2(a)",
        section: null,
        page_number: null,
        marks: null,
      }),
    ]);
    const { data } = await alice.client
      .from("exam_papers")
      .select("exam_year, exam_session")
      .eq("resource_id", paper)
      .single();
    expect(data).toEqual({ exam_year: null, exam_session: null });
  });

  it("replaces questions and updates details on a second save", async () => {
    await savePaper(
      alice,
      paper,
      [{ label: "1", text: "Only question", marks: 10 }],
      2023,
      "Nov/Dec",
    );
    expect((await questionsOf(alice, paper)).map((q) => q.text)).toEqual([
      "Only question",
    ]);
    const { data } = await alice.client
      .from("exam_papers")
      .select("exam_year, exam_session")
      .eq("resource_id", paper)
      .single();
    expect(data).toEqual({ exam_year: 2023, exam_session: "Nov/Dec" });
  });

  it("only accepts resources marked as past papers", async () => {
    const notes = await createResource(alice, null, "notes");
    const { error } = await savePaper(alice, notes, [
      { label: "1", text: "x" },
    ]);
    expect(error?.code).toBe("P0002");
  });

  it("rejects invalid questions without changing anything", async () => {
    const { error } = await savePaper(alice, paper, [
      { label: "1", text: "fine" },
      { label: "2", text: "bad marks", marks: -3 },
    ]);
    expect(error).not.toBeNull();
    expect((await questionsOf(alice, paper)).map((q) => q.text)).toEqual([
      "Only question",
    ]);
  });

  it("does not let another user read or overwrite the paper", async () => {
    const { error } = await savePaper(bob, paper, [
      { label: "1", text: "Bob's" },
    ]);
    expect(error?.code).toBe("P0002");
    expect(await questionsOf(bob, paper)).toEqual([]);
    expect(await questionsOf(alice, paper)).toHaveLength(1);
  });
});

describe("question topics and repeats", () => {
  let alice: TestUser;
  let subjectId: string;
  let topicA: string;
  let topicB: string;
  let q2024: string;
  let q2023: string;
  let qOther: string;

  beforeAll(async () => {
    alice = await signedInUser();
    subjectId = await createSubject(alice);
    await alice.client.rpc("save_syllabus", {
      target_subject: subjectId,
      units: [{ title: "Unit 1", topics: ["A", "B"] }],
    });
    const { data: topics } = await alice.client
      .from("syllabus_topics")
      .select("id, title")
      .eq("subject_id", subjectId);
    topicA = topics!.find((t) => t.title === "A")!.id;
    topicB = topics!.find((t) => t.title === "B")!.id;
    await alice.client
      .from("syllabus_topics")
      .update({ embedding: vector({ 0: 1 }) })
      .eq("id", topicA);
    await alice.client
      .from("syllabus_topics")
      .update({ embedding: vector({ 1: 1 }) })
      .eq("id", topicB);

    const paper2024 = await createResource(alice, subjectId);
    const paper2023 = await createResource(alice, subjectId);
    await savePaper(alice, paper2024, [
      { label: "1", text: "About A" },
      { label: "2", text: "About B" },
    ]);
    await savePaper(
      alice,
      paper2023,
      [{ label: "1", text: "About A again" }],
      2023,
    );
    const [a24, b24] = await questionsOf(alice, paper2024);
    const [a23] = await questionsOf(alice, paper2023);
    [q2024, qOther, q2023] = [a24.id, b24.id, a23.id];

    const embeddings: [string, string][] = [
      [q2024, vector({ 0: 1, 1: 0.2 })],
      [q2023, vector({ 0: 1, 1: 0.25 })],
      [qOther, vector({ 1: 1, 0: 0.1 })],
    ];
    for (const [id, embedding] of embeddings) {
      const { error } = await alice.client
        .from("exam_questions")
        .update({ embedding, embedding_model: "test" })
        .eq("id", id);
      expect(error).toBeNull();
    }
  });

  async function matches() {
    const { data, error } = await alice.client.rpc("question_topic_matches", {
      target_subject: subjectId,
    });
    expect(error).toBeNull();
    const name = (id: string) => (id === topicA ? "A" : "B");
    const q = (id: string) =>
      id === q2024 ? "q2024" : id === q2023 ? "q2023" : "qOther";
    return data!
      .map(
        (row) =>
          `${q(row.question_id)}→${name(row.topic_id)}${row.manual ? " (manual)" : ""}`,
      )
      .sort();
  }

  it("matches each question to its closest topic", async () => {
    expect(await matches()).toEqual(["q2023→A", "q2024→A", "qOther→B"]);
  });

  it("lets the student's own topic choice replace the automatic match", async () => {
    const { error } = await alice.client
      .from("exam_question_topics")
      .insert({ question_id: q2024, topic_id: topicB });
    expect(error).toBeNull();
    expect(await matches()).toEqual([
      "q2023→A",
      "q2024→B (manual)",
      "qOther→B",
    ]);
  });

  it("pairs close questions only across different papers", async () => {
    const { data, error } = await alice.client.rpc("similar_question_pairs", {
      target_subject: subjectId,
    });
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect([data![0].question_a, data![0].question_b].sort()).toEqual(
      [q2023, q2024].sort(),
    );
    expect(data![0].similarity).toBeGreaterThan(0.99);
  });

  it("keeps another user's overrides out", async () => {
    const bob = await signedInUser();
    const { error } = await bob.client
      .from("exam_question_topics")
      .insert({ question_id: q2023, topic_id: topicB });
    expect(error).not.toBeNull();
    const { data } = await bob.client.rpc("question_topic_matches", {
      target_subject: subjectId,
    });
    expect(data).toEqual([]);
  });
});
