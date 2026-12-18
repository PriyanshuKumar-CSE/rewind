// Correcting a page's extracted text (e.g. OCR mistakes).
import { beforeAll, describe, expect, it } from "vitest";

import { signedInUser, type TestUser } from "./helpers";

async function addScan(user: TestUser, content: string) {
  const id = crypto.randomUUID();
  const resource = await user.client.from("resources").insert({
    id,
    title: "Scanned notes",
    kind: "notes",
    file_name: "scan.pdf",
    mime_type: "application/pdf",
    size_bytes: 100,
    content_sha256: crypto.randomUUID().replaceAll("-", "").repeat(2),
    storage_path: `${user.id}/${id}/scan.pdf`,
    status: "ready",
    ocr_model: "test-ocr",
    embedding_model: "test-model",
  });
  expect(resource.error).toBeNull();
  const page = await user.client
    .from("resource_pages")
    .insert({ resource_id: id, page_number: 1, content });
  expect(page.error).toBeNull();
  return id;
}

async function pageOf(user: TestUser, resourceId: string) {
  const { data } = await user.client
    .from("resource_pages")
    .select("content, edited_at")
    .eq("resource_id", resourceId)
    .maybeSingle();
  return data;
}

describe("correct_page_text", () => {
  let alice: TestUser;
  let bob: TestUser;
  let scan: string;

  beforeAll(async () => {
    [alice, bob] = await Promise.all([signedInUser(), signedInUser()]);
    scan = await addScan(
      alice,
      "Two-phase lacking guarantees serializability.",
    );
  });

  it("saves the correction, marks it and queues re-indexing", async () => {
    const { error } = await alice.client.rpc("correct_page_text", {
      target_resource: scan,
      target_page: 1,
      new_content: "Two-phase locking guarantees serializability.",
    });
    expect(error).toBeNull();
    const page = await pageOf(alice, scan);
    expect(page?.content).toBe("Two-phase locking guarantees serializability.");
    expect(page?.edited_at).not.toBeNull();

    const { data: resource } = await alice.client
      .from("resources")
      .select("embedding_model, ocr_model")
      .eq("id", scan)
      .single();
    expect(resource).toEqual({ embedding_model: null, ocr_model: "test-ocr" });

    // Keyword search sees the corrected words.
    const { data: hits } = await alice.client.rpc("search_library", {
      search_query: "locking",
    });
    expect(hits?.some((hit) => hit.resource_id === scan)).toBe(true);
  });

  it("reports a missing page", async () => {
    const { error } = await alice.client.rpc("correct_page_text", {
      target_resource: scan,
      target_page: 9,
      new_content: "x",
    });
    expect(error?.code).toBe("P0002");
  });

  it("does not let another user change the page", async () => {
    const { error } = await bob.client.rpc("correct_page_text", {
      target_resource: scan,
      target_page: 1,
      new_content: "Bob was here",
    });
    expect(error?.code).toBe("P0002");
    const direct = await bob.client
      .from("resource_pages")
      .update({ content: "Bob was here" })
      .eq("resource_id", scan)
      .select();
    expect(direct.data).toEqual([]);
    expect((await pageOf(alice, scan))?.content).toBe(
      "Two-phase locking guarantees serializability.",
    );
  });

  it("only allows the text to change, not which page it is", async () => {
    const { error } = await alice.client
      .from("resource_pages")
      .update({ page_number: 2 })
      .eq("resource_id", scan);
    expect(error?.code).toBe("42501");
  });
});
