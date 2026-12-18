import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";

import {
  classify,
  extractPdf,
  extractPlainText,
  joinTextItems,
  MAX_PAGE_CHARS,
  normaliseText,
  type PdfJs,
} from "./extract";
import { buildTestPdf } from "../../../tests/fixtures/pdf";

const lib = pdfjs as unknown as PdfJs;

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
}

describe("extractPdf", () => {
  it("extracts text page by page with page numbers", async () => {
    const pdf = buildTestPdf([
      ["Unit 1: Relational model", "A relation is a set of tuples."],
      [
        "Unit 2: Normalisation",
        "Lossless decomposition preserves information.",
      ],
    ]);
    const result = await extractPdf(toArrayBuffer(pdf), lib);

    expect(result.pageCount).toBe(2);
    expect(result.status).toBe("ready");
    expect(result.pages.map((p) => p.pageNumber)).toEqual([1, 2]);
    expect(result.pages[1]?.content).toContain("Lossless decomposition");
  });

  it("flags PDFs with no text layer as needing OCR", async () => {
    const pdf = buildTestPdf([[], []]);
    const result = await extractPdf(toArrayBuffer(pdf), lib);
    expect(result.pageCount).toBe(2);
    expect(result.pages).toEqual([]);
    expect(result.status).toBe("needs_ocr");
  });

  it("rejects data that is not a PDF", async () => {
    const junk = new TextEncoder().encode("definitely not a pdf");
    await expect(extractPdf(toArrayBuffer(junk), lib)).rejects.toThrow();
  });
});

describe("joinTextItems", () => {
  it("keeps line breaks and ignores marked-content items", () => {
    const items = [
      { str: "Question 1", hasEOL: true },
      { type: "beginMarkedContent" },
      { str: "Define a key.", hasEOL: false },
    ];
    expect(joinTextItems(items)).toBe("Question 1\nDefine a key.");
  });
});

describe("normaliseText", () => {
  it("collapses whitespace and excess blank lines", () => {
    expect(normaliseText("  a   b \r\n\r\n\r\n\r\n c\t ")).toBe("a b\n\nc");
  });
});

describe("classify", () => {
  it("treats sparse text (page numbers only) as a scan", () => {
    const pages = [
      { pageNumber: 1, content: "1" },
      { pageNumber: 2, content: "2" },
    ];
    expect(classify(pages, 2)).toBe("needs_ocr");
  });
});

describe("extractPlainText", () => {
  it("returns one page for short text", () => {
    const result = extractPlainText("Notes on SQL joins.\n\nInner join...");
    expect(result).toEqual({
      pages: [
        { pageNumber: 1, content: "Notes on SQL joins.\n\nInner join..." },
      ],
      pageCount: 1,
      status: "ready",
    });
  });

  it("splits very long text into pieces within the page limit", () => {
    const paragraph = "word ".repeat(2000).trim();
    const text = Array.from({ length: 30 }, () => paragraph).join("\n\n");
    const result = extractPlainText(text);
    expect(result.pages.length).toBeGreaterThan(1);
    for (const page of result.pages) {
      expect(page.content.length).toBeLessThanOrEqual(MAX_PAGE_CHARS);
    }
    const rejoined = result.pages.map((p) => p.content).join("\n\n");
    expect(rejoined.replace(/\s+/g, " ")).toBe(text.replace(/\s+/g, " "));
  });

  it("marks empty files as having no text", () => {
    expect(extractPlainText("   \n ").status).toBe("needs_ocr");
  });
});
