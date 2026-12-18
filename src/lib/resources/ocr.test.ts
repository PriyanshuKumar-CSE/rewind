import { describe, expect, it } from "vitest";

import { cleanOcrText, MAX_OCR_PAGES, recognizePages, toPage } from "./ocr";

describe("cleanOcrText", () => {
  it("keeps prose and drops stray symbols from rules and specks", () => {
    expect(
      cleanOcrText(
        "UNIT 1  Normal forms\n| ~ .\n—_—\n\nA relation is in BCNF when\nevery determinant is a key.\n'",
      ),
    ).toBe(
      "UNIT 1 Normal forms\n\nA relation is in BCNF when\nevery determinant is a key.",
    );
  });

  it("keeps short numbered lines and question marks", () => {
    expect(cleanOcrText("1. (a) Define ACID. (2)\nQ2")).toBe(
      "1. (a) Define ACID. (2)\nQ2",
    );
  });
});

describe("toPage", () => {
  it("drops low-confidence pages, which are usually noise", () => {
    expect(toPage(1, { text: "lorem ipsum dolor", confidence: 12 })).toBeNull();
    expect(toPage(2, { text: "Deadlock detection", confidence: 81 })).toEqual({
      pageNumber: 2,
      content: "Deadlock detection",
    });
    expect(toPage(3, { text: " | . ", confidence: 90 })).toBeNull();
  });
});

describe("recognizePages", () => {
  const text = "Photosynthesis converts light energy into chemical energy.";

  it("reads every page in order and reports progress", async () => {
    const progress: string[] = [];
    const rendered: number[] = [];
    const result = await recognizePages(
      3,
      async (n) => {
        rendered.push(n);
        return `image ${n}`;
      },
      async (image) => ({
        text: image === "image 2" ? "" : `${text} (${image})`,
        confidence: 88,
      }),
      (done, total) => progress.push(`${done}/${total}`),
    );
    expect(rendered).toEqual([1, 2, 3]);
    expect(progress).toEqual(["0/3", "1/3", "2/3", "3/3"]);
    expect(result.status).toBe("ready");
    expect(result.pageCount).toBe(3);
    expect(result.pages.map((p) => p.pageNumber)).toEqual([1, 3]);
  });

  it("stays unreadable when nothing is recognised", async () => {
    const result = await recognizePages(
      2,
      async () => null,
      async () => ({ text: "", confidence: 0 }),
    );
    expect(result).toEqual({ pages: [], pageCount: 2, status: "needs_ocr" });
  });

  it("stops at the page limit", async () => {
    let calls = 0;
    const result = await recognizePages(
      MAX_OCR_PAGES + 5,
      async () => null,
      async () => {
        calls++;
        return { text, confidence: 90 };
      },
    );
    expect(calls).toBe(MAX_OCR_PAGES);
    expect(result.pageCount).toBe(MAX_OCR_PAGES + 5);
    expect(result.status).toBe("ready");
  });
});
