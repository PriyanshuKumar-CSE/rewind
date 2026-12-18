import "server-only";

import { requireUser } from "@/lib/auth";
import { DataError, type DbError, fail as failIn } from "@/lib/data/errors";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import type {
  ResourceDetailsInput,
  ResourceKind,
} from "@/lib/validation/resources";

// Data access for the resource library. Reads and edits go through the
// user's session (RLS); uploads and text extraction happen in the browser.

const BUCKET = "resources";
/** Signed links to original files expire quickly; they are made per click. */
const SIGNED_URL_SECONDS = 60;

type Row = Database["public"]["Tables"]["resources"]["Row"];
export type ResourceStatus = Row["status"];

export type Resource = {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  kind: ResourceKind;
  status: ResourceStatus;
  statusMessage: string | null;
  /** True when the text was read from a scan or image by OCR. */
  readByOcr: boolean;
  pageCount: number | null;
  subjectId: string | null;
  storagePath: string;
  createdAt: string;
  updatedAt: string;
};

export type ResourcePage = {
  pageNumber: number;
  content: string;
  /** True when the student corrected the extracted text by hand. */
  edited: boolean;
};

function fail(message: string, error: DbError): never {
  failIn("resources", message, error);
}

const COLUMNS =
  "id, title, file_name, mime_type, size_bytes, kind, status, status_message, ocr_model, page_count, subject_id, storage_path, created_at, updated_at";

type SelectedRow = Pick<
  Row,
  | "id"
  | "title"
  | "file_name"
  | "mime_type"
  | "size_bytes"
  | "kind"
  | "status"
  | "status_message"
  | "ocr_model"
  | "page_count"
  | "subject_id"
  | "storage_path"
  | "created_at"
  | "updated_at"
>;

function toResource(row: SelectedRow): Resource {
  return {
    id: row.id,
    title: row.title,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    kind: row.kind as ResourceKind,
    status: row.status,
    statusMessage: row.status_message,
    readByOcr: row.ocr_model !== null && row.status === "ready",
    pageCount: row.page_count,
    subjectId: row.subject_id,
    storagePath: row.storage_path,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listResources(
  filter: { subjectId?: string } = {},
): Promise<Resource[]> {
  const user = await requireUser();
  const supabase = await createClient();
  let query = supabase
    .from("resources")
    .select(COLUMNS)
    .eq("owner_id", user.id)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .limit(500);
  if (filter.subjectId) query = query.eq("subject_id", filter.subjectId);
  const { data, error } = await query;
  if (error) fail("Could not load your library.", error);
  return data.map(toResource);
}

export async function getResource(
  id: string,
): Promise<{ resource: Resource; pages: ResourcePage[] } | null> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resources")
    .select(COLUMNS)
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error) fail("Could not load this resource.", error);
  if (!data) return null;

  const pages = await supabase
    .from("resource_pages")
    .select("page_number, content, edited_at")
    .eq("resource_id", id)
    .order("page_number");
  if (pages.error) fail("Could not load this resource's text.", pages.error);

  return {
    resource: toResource(data),
    pages: pages.data.map((page) => ({
      pageNumber: page.page_number,
      content: page.content,
      edited: page.edited_at !== null,
    })),
  };
}

/** Replaces a page's extracted text with the student's correction. */
export async function correctPageText(
  resourceId: string,
  pageNumber: number,
  content: string,
): Promise<void> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("correct_page_text", {
    target_resource: resourceId,
    target_page: pageNumber,
    new_content: content,
  });
  if (error?.code === "P0002")
    throw new DataError("This page no longer exists.");
  if (error) fail("Could not save the corrected text.", error);
}

export async function updateResourceDetails(
  id: string,
  input: ResourceDetailsInput,
): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("resources")
    .update(
      { title: input.title, kind: input.kind, subject_id: input.subjectId },
      { count: "exact" },
    )
    .eq("id", id)
    .eq("owner_id", user.id);
  if (error || count === 0) fail("Could not save the changes.", error);
}

/** Deletes the stored file first, so a failure never leaves an orphan file. */
export async function deleteResource(id: string): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("resources")
    .select("storage_path")
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error || !data) fail("Could not delete the resource.", error);

  const removed = await supabase.storage
    .from(BUCKET)
    .remove([data.storage_path]);
  if (removed.error) fail("Could not delete the stored file.", removed.error);

  const deleted = await supabase
    .from("resources")
    .delete({ count: "exact" })
    .eq("id", id)
    .eq("owner_id", user.id);
  if (deleted.error || deleted.count === 0) {
    fail("Could not delete the resource.", deleted.error);
  }
}

/** A short-lived link to the original file, or null if it isn't available. */
export async function getSignedFileUrl(id: string): Promise<string | null> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("resources")
    .select("storage_path, status")
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!data || data.status === "uploading") return null;
  const signed = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(data.storage_path, SIGNED_URL_SECONDS);
  return signed.data?.signedUrl ?? null;
}
