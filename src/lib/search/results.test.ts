import { describe, expect, it } from "vitest";

import { groupSearchRows, parseSnippet, type SearchRow } from "./results";

const mark = (word: string) => `\u0002${word}\u0003`;

describe("parseSnippet", () => {
  it("splits highlighted words from plain text", () => {
    expect(
      parseSnippet(`a ${mark("lossless")} join of ${mark("relations")}`),
    ).toEqual([
      { text: "a ", match: false },
      { text: "lossless", match: true },
      { text: " join of ", match: false },
      { text: "relations", match: true },
    ]);
  });

  it("merges adjacent highlighted words", () => {
    expect(parseSnippet(`${mark("lossless")}${mark("join")}`)).toEqual([
      { text: "losslessjoin", match: true },
    ]);
  });

  it("returns plain text when nothing is marked", () => {
    expect(parseSnippet("no matches here")).toEqual([
      { text: "no matches here", match: false },
    ]);
    expect(parseSnippet("")).toEqual([]);
  });

  it("drops unbalanced markers instead of highlighting the rest", () => {
    expect(parseSnippet("start \u0002 never closed")).toEqual([
      { text: "start  never closed", match: false },
    ]);
  });
});

describe("groupSearchRows", () => {
  const row = (
    resource_id: string,
    page_number: number | null,
    rank: number,
  ): SearchRow => ({
    resource_id,
    page_number,
    rank,
    snippet: page_number === null ? null : `page ${page_number}`,
  });

  it("groups pages by resource and orders resources by best match", () => {
    const groups = groupSearchRows([
      row("a", 1, 0.2),
      row("b", 4, 0.9),
      row("a", 2, 0.5),
    ]);
    expect(groups.map((g) => g.resourceId)).toEqual(["b", "a"]);
    expect(groups[1].pages.map((p) => p.pageNumber)).toEqual([2, 1]);
    expect(groups[1].score).toBe(0.5);
  });

  it("flags title matches without adding a page", () => {
    const [group] = groupSearchRows([row("a", null, 0.8), row("a", 3, 0.1)]);
    expect(group.titleMatch).toBe(true);
    expect(group.pages.map((p) => p.pageNumber)).toEqual([3]);
    expect(group.score).toBe(0.8);
  });

  it("keeps only the best pages but counts them all", () => {
    const rows = [1, 2, 3, 4, 5].map((n) => row("a", n, n / 10));
    const [group] = groupSearchRows(rows, 2);
    expect(group.pages.map((p) => p.pageNumber)).toEqual([5, 4]);
    expect(group.pageCount).toBe(5);
  });
});
