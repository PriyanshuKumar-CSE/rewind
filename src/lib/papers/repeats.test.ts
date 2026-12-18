import { describe, expect, it } from "vitest";

import { contentWords, isLikelyRepeat, wordOverlap } from "./repeats";

describe("contentWords", () => {
  it("drops question verbs, stopwords and plural endings", () => {
    expect([
      ...contentWords(
        "Explain the ACID properties of transactions with an example.",
      ),
    ]).toEqual(["acid", "property", "transaction"]);
  });
});

describe("isLikelyRepeat", () => {
  it("accepts a reworded question that shares its subject", () => {
    const a = "Explain the ACID properties of transactions with an example.";
    const b =
      "What are ACID properties? Discuss each property of a transaction.";
    expect(wordOverlap(a, b)).toBeGreaterThanOrEqual(0.3);
    expect(isLikelyRepeat(0.9, a, b)).toBe(true);
  });

  it("rejects different topics that embed close together", () => {
    expect(
      isLikelyRepeat(
        0.915,
        "Explain BCNF with an example.",
        "Explain 3NF with an example.",
      ),
    ).toBe(false);
  });

  it("rejects weak similarity even when words overlap", () => {
    expect(isLikelyRepeat(0.85, "Explain deadlock.", "Explain deadlock.")).toBe(
      false,
    );
  });

  it("accepts near-identical meaning without shared words", () => {
    expect(
      isLikelyRepeat(0.96, "Define a view.", "What is a virtual table?"),
    ).toBe(true);
  });
});
