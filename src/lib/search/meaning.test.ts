import { describe, expect, it } from "vitest";

import {
  type ChunkMatch,
  excerpt,
  groupMeaningMatches,
  pageKey,
} from "./meaning";

const match = (
  resource_id: string,
  page_number: number,
  similarity: number,
  content = `text of ${resource_id} page ${page_number}`,
): ChunkMatch => ({ resource_id, page_number, similarity, content });

describe("groupMeaningMatches", () => {
  it("keeps the best passage per page and orders resources by best page", () => {
    const groups = groupMeaningMatches([
      match("a", 1, 0.83, "weaker passage"),
      match("a", 1, 0.9, "stronger passage"),
      match("b", 2, 0.95),
      match("a", 3, 0.84),
    ]);
    expect(groups.map((g) => g.resourceId)).toEqual(["b", "a"]);
    expect(groups[1].pages).toEqual([
      expect.objectContaining({
        pageNumber: 1,
        excerpt: "stronger passage",
        strength: "strong",
      }),
      expect.objectContaining({ pageNumber: 3, strength: "possible" }),
    ]);
  });

  it("leaves out pages already found by keyword", () => {
    const groups = groupMeaningMatches(
      [match("a", 1, 0.9), match("a", 2, 0.85), match("b", 1, 0.88)],
      { exclude: new Set([pageKey("a", 1), pageKey("b", 1)]) },
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].pages.map((p) => p.pageNumber)).toEqual([2]);
  });

  it("limits pages per resource and the number of resources", () => {
    const rows = [1, 2, 3, 4].flatMap((r) =>
      [1, 2, 3, 4, 5].map((p) => match(`r${r}`, p, 0.83 + r / 100 + p / 1000)),
    );
    const groups = groupMeaningMatches(rows, {
      pagesPerResource: 2,
      maxResources: 3,
    });
    expect(groups.map((g) => g.resourceId)).toEqual(["r4", "r3", "r2"]);
    expect(groups.every((g) => g.pages.length === 2)).toBe(true);
  });
});

describe("excerpt", () => {
  it("keeps short text and tidies whitespace", () => {
    expect(excerpt("  a   short\npassage ")).toBe("a short passage");
  });

  it("cuts long text at a word boundary with an ellipsis", () => {
    const text = "word ".repeat(100);
    const result = excerpt(text, 50);
    expect(result.length).toBeLessThanOrEqual(50);
    expect(result).toMatch(/word…$/);
  });
});
