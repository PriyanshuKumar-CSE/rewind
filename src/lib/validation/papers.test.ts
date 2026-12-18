import { describe, expect, it } from "vitest";

import { reviewedPaperSchema } from "./papers";

const question = {
  label: " 11(a) ",
  section: "",
  pageNumber: 2,
  text: " Explain BCNF. ",
  marks: 13,
};

describe("reviewedPaperSchema", () => {
  it("trims text and turns blank details into null", () => {
    expect(
      reviewedPaperSchema.parse({
        year: null,
        session: "  ",
        questions: [question],
      }),
    ).toEqual({
      year: null,
      session: null,
      questions: [
        { ...question, label: "11(a)", section: null, text: "Explain BCNF." },
      ],
    });
  });

  it("rejects empty questions, bad marks and unlikely years", () => {
    const issues = (input: unknown) =>
      reviewedPaperSchema.safeParse(input).error?.issues.map((i) => i.message);
    expect(issues({ year: 2023, session: null, questions: [] })).toEqual([
      "Add at least one question.",
    ]);
    expect(
      issues({
        year: 23,
        session: null,
        questions: [{ ...question, text: " ", marks: 0 }],
      }),
    ).toEqual([
      "Enter a year from 1950 on.",
      "A question is empty. Add its text or delete it.",
      "Marks must be more than 0.",
    ]);
  });
});
