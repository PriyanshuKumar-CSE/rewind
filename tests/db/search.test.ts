// Keyword search: ranking, snippets, filters and isolation between users.
import { beforeAll, describe, expect, it } from "vitest";

import { newClient, signedInUser, type TestUser } from "./helpers";

const START = "\u0002";
const STOP = "\u0003";

async function addResource(
  user: TestUser,
  fields: { title: string; kind?: string; pages: string[] },
) {
  const id = crypto.randomUUID();
  const resource = await user.client.from("resources").insert({
    id,
    title: fields.title,
    kind: fields.kind ?? "notes",
    file_name: `${fields.title.toLowerCase().replace(/\W+/g, "_")}.pdf`,
    mime_type: "application/pdf",
    size_bytes: 100,
    content_sha256: crypto.randomUUID().replaceAll("-", "").repeat(2),
    storage_path: `${user.id}/${id}/file.pdf`,
    status: "ready",
  });
  expect(resource.error).toBeNull();
  const pages = await user.client.from("resource_pages").insert(
    fields.pages.map((content, index) => ({
      resource_id: id,
      page_number: index + 1,
      content,
    })),
  );
  expect(pages.error).toBeNull();
  return id;
}

describe("search_library", () => {
  let alice: TestUser;
  let bob: TestUser;
  let dbmsNotes: string;
  let dbmsPaper: string;

  beforeAll(async () => {
    [alice, bob] = await Promise.all([signedInUser(), signedInUser()]);
    dbmsNotes = await addResource(alice, {
      title: "DBMS unit 3",
      pages: [
        "Functional dependencies and closure of attributes.",
        "A decomposition is lossless when the natural join of the parts gives back the original relation.",
      ],
    });
    dbmsPaper = await addResource(alice, {
      title: "DBMS 2024 paper",
      kind: "pyq",
      pages: ["Q3. Explain lossless join decomposition with an example."],
    });
    await addResource(bob, {
      title: "Bob's secret notes",
      pages: ["Lossless decomposition, written by Bob."],
    });
  });

  it("finds matching pages with stemming and highlights the matched words", async () => {
    const { data, error } = await alice.client.rpc("search_library", {
      search_query: "decompositions",
    });
    expect(error).toBeNull();
    const pages = data!.filter((row) => row.page_number !== null);
    expect(pages.map((row) => row.resource_id).sort()).toEqual(
      [dbmsNotes, dbmsPaper].sort(),
    );
    const notesPage = pages.find((row) => row.resource_id === dbmsNotes)!;
    expect(notesPage.page_number).toBe(2);
    expect(notesPage.snippet).toContain(`${START}decomposition${STOP}`);
  });

  it("matches titles and file names", async () => {
    const { data } = await alice.client.rpc("search_library", {
      search_query: "unit 3",
    });
    expect(data).toContainEqual(
      expect.objectContaining({ resource_id: dbmsNotes, page_number: null }),
    );
  });

  it("filters by resource kind", async () => {
    const { data } = await alice.client.rpc("search_library", {
      search_query: "lossless",
      kind_filter: "pyq",
    });
    expect(new Set(data!.map((row) => row.resource_id))).toEqual(
      new Set([dbmsPaper]),
    );
  });

  it("never returns another user's resources", async () => {
    const { data } = await bob.client.rpc("search_library", {
      search_query: "lossless decomposition",
    });
    expect(data!.length).toBeGreaterThan(0);
    for (const row of data!) {
      expect([dbmsNotes, dbmsPaper]).not.toContain(row.resource_id);
    }
  });

  it("is not available to signed-out visitors", async () => {
    const { data, error } = await newClient().rpc("search_library", {
      search_query: "lossless",
    });
    expect(data).toBeNull();
    expect(error).not.toBeNull();
  });

  it("returns nothing for an empty or stop-word-only query", async () => {
    for (const search_query of ["", "   ", "the and of"]) {
      const { data, error } = await alice.client.rpc("search_library", {
        search_query,
      });
      expect(error).toBeNull();
      expect(data).toEqual([]);
    }
  });
});
