// Text extraction that runs in the student's browser (see ADR 0001).
// The PDF library is passed in so the same logic runs under tests in Node.

/** Max characters stored per page row; matches the database constraint. */
export const MAX_PAGE_CHARS = 100_000;

/**
 * Below this many letters/digits per page on average, a PDF is treated as
 * scanned (no usable text layer) and flagged for OCR instead.
 */
const MIN_TEXT_CHARS_PER_PAGE = 25;

export type ExtractedPage = { pageNumber: number; content: string };

export type Extraction = {
  pages: ExtractedPage[];
  pageCount: number;
  /** "ready" when usable text was found; "needs_ocr" for scans and images. */
  status: "ready" | "needs_ocr";
};

/** The subset of pdf.js used here. */
export type PdfJs = {
  getDocument(src: { data: Uint8Array; isEvalSupported?: boolean }): {
    promise: Promise<PdfDocument>;
    destroy(): Promise<void>;
  };
};
type PdfDocument = {
  numPages: number;
  getPage(n: number): Promise<{
    getTextContent(): Promise<{ items: unknown[] }>;
    cleanup(): unknown;
  }>;
};

type TextItem = { str: string; hasEOL?: boolean };

function isTextItem(item: unknown): item is TextItem {
  return typeof item === "object" && item !== null && "str" in item;
}

/** Joins pdf.js text items into readable text, keeping line breaks. */
export function joinTextItems(items: unknown[]): string {
  let text = "";
  for (const item of items) {
    if (!isTextItem(item)) continue;
    text += item.str;
    if (item.hasEOL) text += "\n";
  }
  return normaliseText(text);
}

/** Collapses runs of spaces and blank lines; trims each line. */
export function normaliseText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function countTextChars(text: string): number {
  return text.replace(/[^\p{L}\p{N}]/gu, "").length;
}

export function classify(
  pages: ExtractedPage[],
  pageCount: number,
): Extraction["status"] {
  if (pageCount === 0) return "needs_ocr";
  const chars = pages.reduce(
    (sum, page) => sum + countTextChars(page.content),
    0,
  );
  return chars / pageCount >= MIN_TEXT_CHARS_PER_PAGE ? "ready" : "needs_ocr";
}

export async function extractPdf(
  data: ArrayBuffer,
  pdfjs: PdfJs,
): Promise<Extraction> {
  // isEvalSupported: false — never evaluate font programs as code.
  const task = pdfjs.getDocument({
    data: new Uint8Array(data),
    isEvalSupported: false,
  });
  try {
    const doc = await task.promise;
    const pages: ExtractedPage[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = joinTextItems((await page.getTextContent()).items);
      page.cleanup();
      if (content)
        pages.push({
          pageNumber: n,
          content: content.slice(0, MAX_PAGE_CHARS),
        });
    }
    return {
      pages,
      pageCount: doc.numPages,
      status: classify(pages, doc.numPages),
    };
  } finally {
    await task.destroy();
  }
}

/** Splits plain text into page-sized pieces on paragraph boundaries. */
export function extractPlainText(raw: string): Extraction {
  const text = normaliseText(raw);
  const pages: ExtractedPage[] = [];
  let rest = text;
  while (rest.length > 0) {
    let cut = rest.length;
    if (cut > MAX_PAGE_CHARS) {
      const paragraph = rest.lastIndexOf("\n\n", MAX_PAGE_CHARS);
      cut = paragraph > MAX_PAGE_CHARS / 2 ? paragraph : MAX_PAGE_CHARS;
    }
    pages.push({
      pageNumber: pages.length + 1,
      content: rest.slice(0, cut).trim(),
    });
    rest = rest.slice(cut).trimStart();
  }
  return {
    pages,
    pageCount: pages.length,
    status: pages.length > 0 ? "ready" : "needs_ocr",
  };
}
