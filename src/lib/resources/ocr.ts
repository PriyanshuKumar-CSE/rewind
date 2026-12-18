// Text recognition (OCR) for scanned PDFs and images, run in the student's
// browser (ADR 0001). The recognizer and page renderer are passed in, so the
// logic here also runs under tests in Node.
import {
  classify,
  type Extraction,
  type ExtractedPage,
  MAX_PAGE_CHARS,
  normaliseText,
} from "./extract";

/** Bump when the recognizer or its settings change, so scans are read again. */
export const OCR_VERSION = "tesseract-7-eng-v1";
/** Pages a single file is read up to; the rest stay unsearchable. */
export const MAX_OCR_PAGES = 300;
/** Below this mean word confidence (0–100), a page's text is treated as noise. */
export const MIN_OCR_CONFIDENCE = 30;
/** Rendered page width in pixels: about 240 DPI for an A4 or letter page. */
export const RENDER_WIDTH = 2000;

export type OcrResult = { text: string; confidence: number };
export type Recognize<Image> = (image: Image) => Promise<OcrResult>;

/** Share of a line that must be letters or digits for it to be kept. */
const MIN_WORD_SHARE = 0.4;

/**
 * Drops the specks, rules and margins a recognizer reads as stray symbols
 * ("| ~ .", "—_—"), keeping lines that are mostly letters and digits.
 */
export function cleanOcrText(text: string): string {
  const lines = normaliseText(text)
    .split("\n")
    .filter((line) => {
      if (!line) return true;
      const wordChars = line.replace(/[^\p{L}\p{N}]/gu, "").length;
      return (
        wordChars >= 2 &&
        wordChars / line.replace(/\s/g, "").length >= MIN_WORD_SHARE
      );
    });
  return normaliseText(lines.join("\n"));
}

/** A recognized page, or null when it holds nothing worth keeping. */
export function toPage(
  pageNumber: number,
  result: OcrResult,
): ExtractedPage | null {
  if (result.confidence < MIN_OCR_CONFIDENCE) return null;
  const content = cleanOcrText(result.text).slice(0, MAX_PAGE_CHARS);
  return content ? { pageNumber, content } : null;
}

/**
 * Recognizes pages one at a time, so only one rendered page is held in
 * memory. Pages after MAX_OCR_PAGES are not read.
 */
export async function recognizePages<Image>(
  pageCount: number,
  render: (pageNumber: number) => Promise<Image>,
  recognize: Recognize<Image>,
  onProgress?: (done: number, total: number) => void,
): Promise<Extraction> {
  const total = Math.min(pageCount, MAX_OCR_PAGES);
  const pages: ExtractedPage[] = [];
  for (let n = 1; n <= total; n++) {
    onProgress?.(n - 1, total);
    const page = toPage(n, await recognize(await render(n)));
    if (page) pages.push(page);
  }
  onProgress?.(total, total);
  return { pages, pageCount, status: classify(pages, total) };
}
