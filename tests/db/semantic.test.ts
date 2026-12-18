// Semantic search storage: chunk isolation, similarity cut-off and cleanup.
import { beforeAll, describe, expect, it } from "vitest";

import { newClient, signedInUser, type TestUser } from "./helpers";

const DIMS = 384;

/** A unit vector mostly along `axis`, tilted towards `towards` by `mix`. */
function vector(axis: number, towards = axis, mix = 0): string {
  const v = new Array<number>(DIMS).fill(0);
  v[axis] = Math.sqrt(1 - mix * mix);
  v[towards] += mix;
  return JSON.stringify(v);
}

async function addResourceWithChunk(
  user: TestUser,
  fields: { kind?: string; embedding: string; content?: string },
) {
  const id = crypto.randomUUID();
  const resource = await user.client.from("resources").insert({
    id,
    title: "Notes",
    kind: fields.kind ?? "notes",
    file_name: "notes.pdf",
    mime_type: "application/pdf",
    size_bytes: 100,
    content_sha256: crypto.randomUUID().replaceAll("-", "").repeat(2),
    storage_path: `${user.id}/${id}/notes.pdf`,
    status: "ready",
  });
  expect(resource.error).toBeNull();
  const page = await user.client.from("resource_pages").insert({
    resource_id: id,
    page_number: 1,
    content: fields.content ?? "Some text",
  });
  expect(page.error).toBeNull();
  const chunk = await user.client.from("resource_chunks").insert({
    resource_id: id,
    page_number: 1,
    chunk_index: 0,
    content: fields.content ?? "Some text",
    embedding: fields.embedding,
  });
  expect(chunk.error).toBeNull();
  return id;
}

describe("resource_chunks and match_chunks", () => {
  let alice: TestUser;
  let bob: TestUser;
  let close: string;
  let pyq: string;

  beforeAll(async () => {
    [alice, bob] = await Promise.all([signedInUser(), signedInUser()]);
    close = await addResourceWithChunk(alice, { embedding: vector(0, 1, 0.3) });
    pyq = await addResourceWithChunk(alice, {
      kind: "pyq",
      embedding: vector(0, 2, 0.2),
    });
    await addResourceWithChunk(alice, { embedding: vector(5) }); // unrelated
    await addResourceWithChunk(bob, { embedding: vector(0) }); // Bob's twin
  });

  it("returns only close matches, best first, with their similarity", async () => {
    const { data, error } = await alice.client.rpc("match_chunks", {
      query_embedding: vector(0),
    });
    expect(error).toBeNull();
    expect(data!.map((row) => row.resource_id)).toEqual([pyq, close]);
    expect(data![0].similarity).toBeCloseTo(Math.sqrt(1 - 0.04), 5);
  });

  it("applies kind filters and the similarity cut-off", async () => {
    const pyqOnly = await alice.client.rpc("match_chunks", {
      query_embedding: vector(0),
      kind_filter: "pyq",
    });
    expect(pyqOnly.data!.map((row) => row.resource_id)).toEqual([pyq]);

    const strict = await alice.client.rpc("match_chunks", {
      query_embedding: vector(0),
      min_similarity: 0.99,
    });
    expect(strict.data!.map((row) => row.resource_id)).toEqual([]);
  });

  it("never returns or exposes another user's chunks", async () => {
    const matches = await bob.client.rpc("match_chunks", {
      query_embedding: vector(0),
    });
    for (const row of matches.data!) {
      expect([close, pyq]).not.toContain(row.resource_id);
    }
    const rows = await bob.client
      .from("resource_chunks")
      .select("id")
      .in("resource_id", [close, pyq]);
    expect(rows.data).toEqual([]);

    const forged = await bob.client.from("resource_chunks").insert({
      resource_id: close,
      page_number: 1,
      chunk_index: 1,
      content: "forged",
      embedding: vector(0),
    });
    expect(forged.error).not.toBeNull();
  });

  it("is not available to signed-out visitors", async () => {
    const { data, error } = await newClient().rpc("match_chunks", {
      query_embedding: vector(0),
    });
    expect(data).toBeNull();
    expect(error).not.toBeNull();
  });

  it("removes chunks when their page is re-extracted", async () => {
    const deleted = await alice.client
      .from("resource_pages")
      .delete()
      .eq("resource_id", close);
    expect(deleted.error).toBeNull();
    const rows = await alice.client
      .from("resource_chunks")
      .select("id")
      .eq("resource_id", close);
    expect(rows.data).toEqual([]);
  });

  it("rejects vectors of the wrong size", async () => {
    const id = await addResourceWithChunk(alice, { embedding: vector(3) });
    const wrong = await alice.client.from("resource_chunks").insert({
      resource_id: id,
      page_number: 1,
      chunk_index: 1,
      content: "short vector",
      embedding: JSON.stringify([1, 0, 0]),
    });
    expect(wrong.error).not.toBeNull();
  });
});
