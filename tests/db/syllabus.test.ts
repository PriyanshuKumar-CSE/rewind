// Syllabus storage and topic coverage.
import { beforeAll, describe, expect, it } from "vitest";

import { signedInUser, type TestUser } from "./helpers";

const DIMS = 384;

/** A unit vector built from weights on a few axes. */
function vector(weights: Record<number, number>): string {
  const v = new Array<number>(DIMS).fill(0);
  for (const [axis, w] of Object.entries(weights)) v[Number(axis)] = w;
  const norm = Math.hypot(...v);
  return JSON.stringify(v.map((x) => x / norm));
}

async function createSubject(user: TestUser, name = "DBMS") {
  const { data, error } = await user.client
    .from("subjects")
    .insert({ name })
    .select("id")
    .single();
  expect(error).toBeNull();
  return data!.id;
}

async function addChunk(
  user: TestUser,
  subjectId: string | null,
  pageNumber: number,
  embedding: string,
  resourceId: string = crypto.randomUUID(),
) {
  const exists = await user.client
    .from("resources")
    .select("id")
    .eq("id", resourceId);
  if (!exists.data?.length) {
    const inserted = await user.client.from("resources").insert({
      id: resourceId,
      title: "Notes",
      file_name: "notes.pdf",
      mime_type: "application/pdf",
      size_bytes: 100,
      content_sha256: crypto.randomUUID().replaceAll("-", "").repeat(2),
      storage_path: `${user.id}/${resourceId}/notes.pdf`,
      status: "ready",
      subject_id: subjectId,
    });
    expect(inserted.error).toBeNull();
  }
  const page = await user.client.from("resource_pages").insert({
    resource_id: resourceId,
    page_number: pageNumber,
    content: "text",
  });
  expect(page.error).toBeNull();
  const chunk = await user.client.from("resource_chunks").insert({
    resource_id: resourceId,
    page_number: pageNumber,
    chunk_index: 0,
    content: "text",
    embedding,
  });
  expect(chunk.error).toBeNull();
  return resourceId;
}

async function readSyllabus(user: TestUser, subjectId: string) {
  const { data, error } = await user.client
    .from("syllabus_units")
    .select("title, position, syllabus_topics(title, position)")
    .eq("subject_id", subjectId)
    .order("position");
  expect(error).toBeNull();
  return data!.map((unit) => ({
    title: unit.title,
    topics: unit.syllabus_topics
      .sort((a, b) => a.position - b.position)
      .map((t) => t.title),
  }));
}

describe("save_syllabus", () => {
  let alice: TestUser;
  let bob: TestUser;
  let subjectId: string;

  beforeAll(async () => {
    [alice, bob] = await Promise.all([signedInUser(), signedInUser()]);
    subjectId = await createSubject(alice);
  });

  it("saves units and topics in order, trimming titles", async () => {
    const { error } = await alice.client.rpc("save_syllabus", {
      target_subject: subjectId,
      units: [
        { title: " Unit 1: Introduction ", topics: ["ER model", " Keys "] },
        { title: "Unit 2: SQL", topics: ["Joins"] },
      ],
    });
    expect(error).toBeNull();
    expect(await readSyllabus(alice, subjectId)).toEqual([
      { title: "Unit 1: Introduction", topics: ["ER model", "Keys"] },
      { title: "Unit 2: SQL", topics: ["Joins"] },
    ]);
  });

  it("replaces the previous syllabus", async () => {
    await alice.client.rpc("save_syllabus", {
      target_subject: subjectId,
      units: [{ title: "Only unit", topics: ["Only topic"] }],
    });
    expect(await readSyllabus(alice, subjectId)).toEqual([
      { title: "Only unit", topics: ["Only topic"] },
    ]);
  });

  it("rejects invalid input without changing anything", async () => {
    const { error } = await alice.client.rpc("save_syllabus", {
      target_subject: subjectId,
      units: [{ title: "", topics: ["x"] }],
    });
    expect(error).not.toBeNull();
    expect(await readSyllabus(alice, subjectId)).toEqual([
      { title: "Only unit", topics: ["Only topic"] },
    ]);
  });

  it("does not let another user read or replace it", async () => {
    const { error } = await bob.client.rpc("save_syllabus", {
      target_subject: subjectId,
      units: [{ title: "Bob's unit", topics: [] }],
    });
    expect(error?.code).toBe("P0002");
    expect(await readSyllabus(bob, subjectId)).toEqual([]);
    expect(await readSyllabus(alice, subjectId)).toHaveLength(1);
  });

  it("keeps topics that are still listed, with their embeddings", async () => {
    const subject = await createSubject(alice, "Kept");
    const save = (units: { title: string; topics: string[] }[]) =>
      alice.client.rpc("save_syllabus", { target_subject: subject, units });
    const topicsNow = async () => {
      const { data } = await alice.client
        .from("syllabus_topics")
        .select("id, title, embedding_model, syllabus_units(title)")
        .eq("subject_id", subject);
      return new Map(data!.map((t) => [t.title, t]));
    };

    await save([
      { title: "Unit 1", topics: ["Keys", "Joins", "Views"] },
      { title: "Unit 2", topics: ["Locks"] },
    ]);
    const before = await topicsNow();
    await alice.client
      .from("syllabus_topics")
      .update({ embedding_model: "m" })
      .eq("subject_id", subject);

    // Reorder, rename a unit, drop one topic, add one, change case of one.
    const { error } = await save([
      { title: "Unit 2 — Transactions", topics: ["Locks"] },
      { title: "unit 1", topics: ["joins", "Keys", "Triggers"] },
    ]);
    expect(error).toBeNull();
    expect(await readSyllabus(alice, subject)).toEqual([
      { title: "Unit 2 — Transactions", topics: ["Locks"] },
      { title: "unit 1", topics: ["joins", "Keys", "Triggers"] },
    ]);

    const after = await topicsNow();
    expect(after.get("Keys")!.id).toBe(before.get("Keys")!.id);
    expect(after.get("joins")!.id).toBe(before.get("Joins")!.id);
    expect(after.get("Locks")!.id).toBe(before.get("Locks")!.id);
    expect([...after.values()].map((t) => t.id)).not.toContain(
      before.get("Views")!.id,
    );
    // Unchanged topic in the same unit keeps its embedding; a reworded one,
    // or one whose unit was replaced, is embedded again.
    expect(after.get("Keys")!.embedding_model).toBe("m");
    expect(after.get("joins")!.embedding_model).toBeNull();
    expect(after.get("Locks")!.embedding_model).toBeNull();
    expect(after.get("Triggers")!.embedding_model).toBeNull();
  });

  it("keeps topics in the same subject as their unit", async () => {
    const other = await createSubject(alice, "Networks");
    const { data: unit } = await alice.client
      .from("syllabus_units")
      .select("id")
      .eq("subject_id", subjectId)
      .single();
    const { error } = await alice.client.from("syllabus_topics").insert({
      subject_id: other,
      unit_id: unit!.id,
      position: 9,
      title: "Misfiled",
    });
    expect(error).not.toBeNull();
  });
});

describe("syllabus_coverage", () => {
  let alice: TestUser;
  let subjectId: string;
  let topicA: string;
  let topicB: string;
  let topicC: string;
  let notes: string;

  beforeAll(async () => {
    alice = await signedInUser();
    subjectId = await createSubject(alice);
    await alice.client.rpc("save_syllabus", {
      target_subject: subjectId,
      units: [{ title: "Unit 1", topics: ["A", "B", "C"] }],
    });
    const { data: topics } = await alice.client
      .from("syllabus_topics")
      .select("id, title")
      .eq("subject_id", subjectId);
    const id = (title: string) => topics!.find((t) => t.title === title)!.id;
    [topicA, topicB, topicC] = [id("A"), id("B"), id("C")];
    const embeddings: Record<string, string> = {
      [topicA]: vector({ 0: 1 }),
      [topicB]: vector({ 1: 1 }),
      [topicC]: vector({ 2: 1 }),
    };
    for (const [topicId, embedding] of Object.entries(embeddings)) {
      const { error } = await alice.client
        .from("syllabus_topics")
        .update({ embedding, embedding_model: "test" })
        .eq("id", topicId);
      expect(error).toBeNull();
    }

    // Page 1 is clearly about A (but loosely like B too); page 2 sits
    // between A and B; page 3 is unrelated to every topic.
    notes = await addChunk(alice, subjectId, 1, vector({ 0: 1, 1: 0.3 }));
    await addChunk(alice, subjectId, 2, vector({ 0: 1, 1: 1 }), notes);
    await addChunk(alice, subjectId, 3, vector({ 9: 1 }), notes);
    // A file in no subject is never counted, however close it is.
    await addChunk(alice, null, 1, vector({ 0: 1 }));
  });

  async function coverage(minSimilarity: number) {
    const { data, error } = await alice.client.rpc("syllabus_coverage", {
      target_subject: subjectId,
      min_similarity: minSimilarity,
    });
    expect(error).toBeNull();
    return data!
      .map(
        (row) =>
          `${row.topic_id === topicA ? "A" : row.topic_id === topicB ? "B" : "C"}:${row.page_number}`,
      )
      .sort();
  }

  it("gives each page to the topic it matches best, sharing near-ties", async () => {
    // Page 1 → A only (B is far behind); page 2 → A and B (a tie).
    expect(await coverage(0.6)).toEqual(["A:1", "A:2", "B:2"]);
  });

  it("drops matches below the similarity floor", async () => {
    // Page 2 scores ~0.71 against A and B, below the floor.
    expect(await coverage(0.8)).toEqual(["A:1"]);
  });

  it("only counts files in the subject, and only the owner's", async () => {
    const bob = await signedInUser();
    const { data } = await bob.client.rpc("syllabus_coverage", {
      target_subject: subjectId,
      min_similarity: 0,
    });
    expect(data).toEqual([]);
    expect(await coverage(0.6)).not.toContain("C:1");
  });
});
