// Runs OCR on stored scans and images in the browser. Tesseract runs in a
// web worker; its engine and English model (a few MB) are downloaded from a
// CDN on first use and cached by the browser.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Worker } from "tesseract.js";

import type { Database } from "@/lib/supabase/database.types";

import type { Extraction } from "./extract";
import {
  OCR_VERSION,
  RENDER_WIDTH,
  type Recognize,
  recognizePages,
} from "./ocr";
import { loadPdfJs } from "./pdfjs-browser";
import { replacePages } from "./upload";

type Client = SupabaseClient<Database>;
type PdfJs = typeof import("pdfjs-dist");
type PdfDocument = Awaited<ReturnType<PdfJs["getDocument"]>["promise"]>;

export type OcrTarget = { id: string; mimeType: string; storagePath: string };

let worker: Promise<Worker> | null = null;

function getWorker(): Promise<Worker> {
  worker ??= import("tesseract.js").then(({ createWorker, OEM }) =>
    createWorker("eng", OEM.LSTM_ONLY),
  );
  return worker;
}

/** Frees the recognizer's memory (tens of MB) once a run is over. */
export async function stopOcr(): Promise<void> {
  const current = worker;
  worker = null;
  if (current) await (await current).terminate().catch(() => {});
}

const recognize: Recognize<HTMLCanvasElement> = async (canvas) => {
  const { data } = await (await getWorker()).recognize(canvas);
  return { text: data.text, confidence: data.confidence };
};

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

async function renderPdfPage(doc: PdfDocument, pageNumber: number) {
  const page = await doc.getPage(pageNumber);
  const natural = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({
    scale: Math.min(RENDER_WIDTH / natural.width, 4),
  });
  const canvas = canvasOf(viewport.width, viewport.height);
  await page.render({ canvas, viewport }).promise;
  page.cleanup();
  return canvas;
}

/** Draws an image onto a canvas, enlarging small ones so text is legible. */
async function renderImage(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  const scale = bitmap.width < RENDER_WIDTH / 2 ? 2 : 1;
  const canvas = canvasOf(bitmap.width * scale, bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the image for OCR.");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

async function recognizeFile(
  blob: Blob,
  mimeType: string,
  onProgress: (done: number, total: number) => void,
): Promise<Extraction> {
  if (mimeType !== "application/pdf") {
    return recognizePages(1, () => renderImage(blob), recognize, onProgress);
  }
  const pdfjs = (await loadPdfJs()) as unknown as PdfJs;
  const task = pdfjs.getDocument({
    data: new Uint8Array(await blob.arrayBuffer()),
  });
  try {
    const doc = await task.promise;
    return await recognizePages(
      doc.numPages,
      (n) => renderPdfPage(doc, n),
      recognize,
      onProgress,
    );
  } finally {
    await task.destroy();
  }
}

/** Scans and images whose text hasn't been recognized by this OCR version. */
export async function listNeedingOcr(supabase: Client): Promise<OcrTarget[]> {
  const { data, error } = await supabase
    .from("resources")
    .select("id, mime_type, storage_path")
    .eq("status", "needs_ocr")
    .is("archived_at", null)
    .or(`ocr_model.is.null,ocr_model.neq.${OCR_VERSION}`)
    .order("created_at", { ascending: true })
    .limit(50);
  if (error) throw new Error("Could not check which scans need reading.");
  return data.map((row) => ({
    id: row.id,
    mimeType: row.mime_type,
    storagePath: row.storage_path,
  }));
}

/**
 * Reads a scan's text and saves it as the resource's pages. The resource
 * becomes ready (and is indexed for search next), or stays a scan with a
 * note when nothing readable was found.
 */
export async function ocrResource(
  supabase: Client,
  target: OcrTarget,
  onProgress: (done: number, total: number) => void,
): Promise<"ready" | "needs_ocr"> {
  const download = await supabase.storage
    .from("resources")
    .download(target.storagePath);
  if (download.error) throw new Error("Could not read the stored file.");

  const result = await recognizeFile(
    download.data,
    target.mimeType,
    onProgress,
  );

  if (result.status === "ready") {
    await replacePages(supabase, target.id, result.pages);
  }
  const { error } = await supabase
    .from("resources")
    .update({
      status: result.status,
      page_count: result.pageCount,
      ocr_model: OCR_VERSION,
      embedding_model: null,
      status_message:
        result.status === "ready"
          ? null
          : "Text recognition found no readable text in this file.",
    })
    .eq("id", target.id)
    // Leave it alone if it was reprocessed or deleted meanwhile.
    .eq("status", "needs_ocr");
  if (error) throw new Error("Could not save the recognized text.");
  return result.status;
}
