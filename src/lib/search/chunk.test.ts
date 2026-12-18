import { describe, expect, it } from "vitest";

import { chunkText, embeddingInput } from "./chunk";

const sentence = (n: number) =>
  `Sentence number ${n} explains one more idea about databases.`;

describe("chunkText", () => {
  it("keeps short text as one passage and tidies whitespace", () => {
    expect(
      chunkText("A lossless   decomposition\nkeeps every tuple after a join."),
    ).toEqual(["A lossless decomposition keeps every tuple after a join."]);
  });

  it("splits long text at sentence ends within the size limit", () => {
    const text = Array.from({ length: 40 }, (_, i) => sentence(i)).join(" ");
    const chunks = chunkText(text, 300);
    expect(chunks.length).toBeGreaterThan(5);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(300);
      expect(chunk).toMatch(/^Sentence number \d+/);
      expect(chunk).toMatch(/databases\.$/);
    }
  });

  it("repeats the previous sentence so ideas are not cut in half", () => {
    const text = Array.from({ length: 12 }, (_, i) => sentence(i)).join(" ");
    const [first, second] = chunkText(text, 200);
    const lastOfFirst = first.split(/(?<=\.) /).at(-1)!;
    expect(second.startsWith(lastOfFirst)).toBe(true);
  });

  it("covers every sentence", () => {
    const all = Array.from({ length: 30 }, (_, i) => sentence(i));
    const joined = chunkText(all.join(" "), 250).join(" ");
    for (const s of all) expect(joined).toContain(s);
  });

  it("breaks a single overlong sentence at word boundaries", () => {
    const words = Array.from({ length: 120 }, (_, i) => `word${i}`).join(" ");
    const chunks = chunkText(words, 200);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(200);
      expect(chunk).not.toMatch(/^\s|\s$/);
    }
    expect(chunks.join(" ").split(" ")).toHaveLength(120);
  });

  it("drops noise like page numbers and rules", () => {
    expect(chunkText("12\n\n---\n\n* * *")).toEqual([]);
    expect(chunkText("")).toEqual([]);
  });
});

describe("embeddingInput", () => {
  it("prefixes the passage with its resource title", () => {
    expect(embeddingInput("DBMS unit 2", "Lossless joins.")).toBe(
      "DBMS unit 2: Lossless joins.",
    );
  });
});
