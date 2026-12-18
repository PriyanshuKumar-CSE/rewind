// Isolation tests for resources, extracted pages and the private bucket.
import { beforeAll, describe, expect, it } from "vitest";

import { newClient, signedInUser, type TestUser } from "./helpers";

const SHA = "a".repeat(64);
const pdfBytes = new TextEncoder().encode("%PDF-1.4 test");

async function createResource(
  user: TestUser,
  overrides: Record<string, unknown> = {},
) {
  const id = crypto.randomUUID();
  const { data, error } = await user.client
    .from("resources")
    .insert({
      id,
      title: "Lecture 1",
      file_name: "lecture-1.pdf",
      mime_type: "application/pdf",
      size_bytes: pdfBytes.byteLength,
      content_sha256: SHA,
      storage_path: `${user.id}/${id}/lecture-1.pdf`,
      ...overrides,
    })
    .select("id, storage_path")
    .single();
  return { data, error };
}

describe("row-level security: resources and pages", () => {
  let alice: TestUser;
  let bob: TestUser;
  let resourceId: string;
  let storagePath: string;

  beforeAll(async () => {
    [alice, bob] = await Promise.all([signedInUser(), signedInUser()]);
    const { data, error } = await createResource(alice);
    expect(error).toBeNull();
    resourceId = data!.id;
    storagePath = data!.storage_path;

    const page = await alice.client
      .from("resource_pages")
      .insert({
        resource_id: resourceId,
        page_number: 1,
        content: "Lossless decomposition",
      });
    expect(page.error).toBeNull();

    const upload = await alice.client.storage
      .from("resources")
      .upload(storagePath, pdfBytes, { contentType: "application/pdf" });
    expect(upload.error).toBeNull();
  });

  it("hides resources and pages from other users", async () => {
    const resources = await bob.client.from("resources").select("id");
    const pages = await bob.client.from("resource_pages").select("id");
    expect(resources.data).toEqual([]);
    expect(pages.data).toEqual([]);
  });

  it("rejects a storage path outside the owner's own folder", async () => {
    const id = crypto.randomUUID();
    const { error } = await createResource(alice, {
      id,
      storage_path: `${bob.id}/${id}/sneaky.pdf`,
    });
    expect(error).not.toBeNull();
  });

  it("does not let a user add pages to someone else's resource", async () => {
    const { error } = await bob.client
      .from("resource_pages")
      .insert({ resource_id: resourceId, page_number: 2, content: "Planted" });
    expect(error).not.toBeNull();
  });

  it("does not let a user file a resource under someone else's subject", async () => {
    const subject = await bob.client
      .from("subjects")
      .insert({ name: "Bob's subject" })
      .select("id")
      .single();
    const { error } = await createResource(alice, {
      subject_id: subject.data!.id,
    });
    expect(error).not.toBeNull();
  });

  it("rejects unsupported file types at the database layer", async () => {
    const { error } = await createResource(alice, {
      mime_type: "application/x-msdownload",
    });
    expect(error).not.toBeNull();
  });

  it("lets only the owner download a file", async () => {
    const own = await alice.client.storage
      .from("resources")
      .download(storagePath);
    expect(own.error).toBeNull();

    const other = await bob.client.storage
      .from("resources")
      .download(storagePath);
    expect(other.data).toBeNull();

    const anon = await newClient()
      .storage.from("resources")
      .download(storagePath);
    expect(anon.data).toBeNull();
  });

  it("does not let a user upload into someone else's folder", async () => {
    const { error } = await bob.client.storage
      .from("resources")
      .upload(`${alice.id}/${crypto.randomUUID()}/x.pdf`, pdfBytes, {
        contentType: "application/pdf",
      });
    expect(error).not.toBeNull();
  });

  it("does not let a user delete someone else's file", async () => {
    await bob.client.storage.from("resources").remove([storagePath]);
    const stillThere = await alice.client.storage
      .from("resources")
      .download(storagePath);
    expect(stillThere.error).toBeNull();
  });

  it("deletes extracted pages with their resource", async () => {
    const removed = await alice.client
      .from("resources")
      .delete({ count: "exact" })
      .eq("id", resourceId);
    expect(removed.count).toBe(1);
    const pages = await alice.client
      .from("resource_pages")
      .select("id")
      .eq("resource_id", resourceId);
    expect(pages.data).toEqual([]);
  });
});
