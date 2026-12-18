// Browser-side upload pipeline (ADR 0001): the original file goes to private
// storage and the extracted text to the owner's rows, straight from the
// browser. Every step records its outcome on the resource, so nothing is
// silently lost if a step fails or the tab closes.
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

import {
  type ExtractedPage,
  type Extraction,
  extractPdf,
  extractPlainText,
} from "./extract";
import {
  checkFile,
  sha256Hex,
  storageFileName,
  titleFromFileName,
} from "./files";
import { loadPdfJs } from "./pdfjs-browser";

type Client = SupabaseClient<Database>;

export type UploadOptions = {
  subjectId: string | null;
  kind: "notes" | "pyq" | "syllabus" | "other";
};

export type UploadResult =
  | { outcome: "uploaded"; resourceId: string; status: "ready" | "needs_ocr" }
  | { outcome: "duplicate"; existingTitle: string }
  | { outcome: "rejected"; reason: string }
  | { outcome: "failed"; reason: string; resourceId?: string };

const PAGE_BATCH = 50;
const BUCKET = "resources";

async function extract(blob: Blob, mimeType: string): Promise<Extraction> {
  if (mimeType === "application/pdf") {
    return extractPdf(await blob.arrayBuffer(), await loadPdfJs());
  }
  if (mimeType.startsWith("text/")) {
    return extractPlainText(await blob.text());
  }
  // Images have no text layer: background OCR reads them (see ocr.ts).
  return { pages: [], pageCount: 1, status: "needs_ocr" };
}

/** Replaces a resource's extracted pages, e.g. after a retry or OCR. */
export async function replacePages(
  supabase: Client,
  resourceId: string,
  pages: ExtractedPage[],
): Promise<void> {
  const cleared = await supabase
    .from("resource_pages")
    .delete()
    .eq("resource_id", resourceId);
  if (cleared.error) throw new Error("Could not save the extracted text.");
  for (let i = 0; i < pages.length; i += PAGE_BATCH) {
    const batch = pages.slice(i, i + PAGE_BATCH).map((page) => ({
      resource_id: resourceId,
      page_number: page.pageNumber,
      content: page.content,
    }));
    const { error } = await supabase.from("resource_pages").insert(batch);
    if (error) throw new Error("Could not save the extracted text.");
  }
}

async function setStatus(
  supabase: Client,
  id: string,
  status: "processing" | "ready" | "needs_ocr" | "failed",
  extra: {
    status_message?: string | null;
    page_count?: number;
    embedding_model?: null;
    ocr_model?: null;
  } = {},
) {
  const { error } = await supabase
    .from("resources")
    .update({ status, status_message: null, ...extra })
    .eq("id", id);
  if (error) throw new Error("Could not update the resource status.");
}

/**
 * Extracts text from a stored resource and saves it, replacing any pages
 * from an earlier attempt. Used for new uploads and for retries.
 */
export async function processResource(
  supabase: Client,
  resource: { id: string; mimeType: string; storagePath: string },
  file?: Blob,
): Promise<"ready" | "needs_ocr"> {
  // Old passages go with the old pages, so the resource needs re-indexing,
  // and a scan is read again by OCR.
  await setStatus(supabase, resource.id, "processing", {
    embedding_model: null,
    ocr_model: null,
  });
  try {
    let blob = file;
    if (!blob) {
      const download = await supabase.storage
        .from(BUCKET)
        .download(resource.storagePath);
      if (download.error) throw new Error("Could not read the stored file.");
      blob = download.data;
    }

    const result = await extract(blob, resource.mimeType);

    await replacePages(supabase, resource.id, result.pages);

    await setStatus(supabase, resource.id, result.status, {
      page_count: result.pageCount,
    });
    return result.status;
  } catch (error) {
    const message =
      error instanceof Error && error.message.startsWith("Could not")
        ? error.message
        : "Couldn't read text from this file. The original is saved and can still be opened.";
    await setStatus(supabase, resource.id, "failed", {
      status_message: message,
    }).catch(() => {
      // The status write itself failed; the row stays "processing" and the
      // library offers a retry for stalled items.
    });
    throw new Error(message);
  }
}

export async function uploadResource(
  supabase: Client,
  file: File,
  options: UploadOptions,
): Promise<UploadResult> {
  const check = checkFile(file);
  if (!check.ok) return { outcome: "rejected", reason: check.reason };

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user)
    return {
      outcome: "failed",
      reason: "Your session has expired. Sign in again.",
    };

  const bytes = await file.arrayBuffer();
  const hash = await sha256Hex(bytes);

  const existing = await supabase
    .from("resources")
    .select("title")
    .eq("content_sha256", hash)
    .limit(1)
    .maybeSingle();
  if (existing.data)
    return { outcome: "duplicate", existingTitle: existing.data.title };

  const id = crypto.randomUUID();
  const storagePath = `${auth.user.id}/${id}/${storageFileName(file.name)}`;

  const created = await supabase.from("resources").insert({
    id,
    subject_id: options.subjectId,
    kind: options.kind,
    title: titleFromFileName(file.name),
    file_name: file.name.slice(0, 255),
    mime_type: check.mimeType,
    size_bytes: file.size,
    content_sha256: hash,
    storage_path: storagePath,
  });
  if (created.error) {
    return {
      outcome: "failed",
      reason: `Couldn't add “${file.name}”. Please try again.`,
    };
  }

  const stored = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, file, { contentType: check.mimeType, upsert: false });
  if (stored.error) {
    await setStatus(supabase, id, "failed", {
      status_message:
        "The upload didn't finish. Delete this item and upload the file again.",
    }).catch(() => {});
    return {
      outcome: "failed",
      resourceId: id,
      reason: `Uploading “${file.name}” failed. Check your connection and try again.`,
    };
  }

  try {
    const status = await processResource(
      supabase,
      { id, mimeType: check.mimeType, storagePath },
      file,
    );
    return { outcome: "uploaded", resourceId: id, status };
  } catch (error) {
    return {
      outcome: "failed",
      resourceId: id,
      reason: error instanceof Error ? error.message : "Processing failed.",
    };
  }
}
