import { describe, expect, it } from "vitest";

import { isInterrupted, STALLED_AFTER_MS, withInterruptedFlag } from "./status";

const now = Date.parse("2026-12-18T12:00:00Z");
const ago = (ms: number) => new Date(now - ms).toISOString();

describe("isInterrupted", () => {
  it("is false for items still within the processing window", () => {
    expect(
      isInterrupted({ status: "processing", updatedAt: ago(60_000) }, now),
    ).toBe(false);
  });

  it("is true for processing items that stalled", () => {
    expect(
      isInterrupted(
        { status: "processing", updatedAt: ago(STALLED_AFTER_MS + 1) },
        now,
      ),
    ).toBe(true);
  });

  it("is true for uploads that never finished", () => {
    expect(
      isInterrupted({ status: "uploading", updatedAt: ago(10 * 60_000) }, now),
    ).toBe(true);
  });

  it("is never true for finished items", () => {
    for (const status of ["ready", "needs_ocr", "failed"]) {
      expect(
        isInterrupted({ status, updatedAt: ago(24 * 3600_000) }, now),
      ).toBe(false);
    }
  });
});

describe("withInterruptedFlag", () => {
  it("adds the flag and keeps the other fields", () => {
    const [item] = withInterruptedFlag(
      [{ id: "a", status: "processing", updatedAt: ago(STALLED_AFTER_MS * 2) }],
      now,
    );
    expect(item).toEqual({
      id: "a",
      status: "processing",
      updatedAt: ago(STALLED_AFTER_MS * 2),
      interrupted: true,
    });
  });
});
