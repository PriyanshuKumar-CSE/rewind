import { describe, expect, it } from "vitest";

import {
  type AnalyticsPaper,
  type AnalyticsQuestion,
  analysePapers,
} from "./analytics";

const paper = (id: string, year: number | null): AnalyticsPaper => ({
  resourceId: id,
  title: `Paper ${id}`,
  year,
  session: null,
});

const question = (
  id: string,
  resourceId: string,
  text: string,
  marks: number | null = null,
): AnalyticsQuestion => ({
  id,
  resourceId,
  label: id,
  text,
  marks,
  pageNumber: 1,
});

describe("analysePapers", () => {
  const papers = [
    paper("p21", 2021),
    paper("p22", 2022),
    paper("p23", 2023),
    paper("px", null),
  ];
  const questions = [
    question("q1", "p21", "Explain the ACID properties of transactions.", 13),
    question(
      "q2",
      "p22",
      "What are ACID properties? Discuss each property of a transaction.",
      13,
    ),
    question("q3", "p23", "Explain BCNF with an example.", 16),
    question("q4", "px", "Explain BCNF.", null),
    question("q5", "p23", "Explain 3NF with an example.", 2),
    question("q6", "p23", "Something off-syllabus."),
  ];
  const matches = [
    { questionId: "q1", topicId: "acid", manual: false },
    { questionId: "q2", topicId: "acid", manual: false },
    { questionId: "q3", topicId: "nf", manual: false },
    { questionId: "q4", topicId: "nf", manual: true },
    { questionId: "q5", topicId: "nf", manual: false },
  ];
  const pairs = [
    { questionA: "q1", questionB: "q2", similarity: 0.9 },
    { questionA: "q3", questionB: "q5", similarity: 0.915 },
  ];

  const result = analysePapers({ papers, questions, matches, pairs });
  const topic = (id: string) => result.topics.find((t) => t.topicId === id)!;

  it("counts papers, questions and unmatched questions", () => {
    expect(result).toMatchObject({
      paperCount: 4,
      questionCount: 6,
      unmatchedCount: 1,
      enoughEvidence: true,
    });
  });

  it("collects how often, when and for how many marks a topic was asked", () => {
    expect(topic("nf")).toMatchObject({
      paperCount: 2,
      years: [2023],
      knownMarks: 18,
      recentHits: 1,
      recentWindow: 3,
    });
    expect(topic("nf").questions.map((q) => q.id)).toEqual(["q3", "q5", "q4"]);
    expect(topic("acid")).toMatchObject({
      paperCount: 2,
      years: [2022, 2021],
      knownMarks: 26,
      recentHits: 2,
    });
  });

  it("suggests repeats only for reworded questions on the same topic", () => {
    expect(topic("acid").repeats.map(([a, b]) => [a.id, b.id])).toEqual([
      ["q2", "q1"],
    ]);
    expect(topic("nf").repeats).toEqual([]);
  });

  it("weights frequency, recency and marks into a priority", () => {
    // acid: 2/4 papers, 2 of last 3, 26/26 marks; nf: 2/4, 1/3, 18/26.
    expect(topic("acid").priority!.score).toBeCloseTo(
      0.5 * 0.5 + 0.3 * (2 / 3) + 0.2 * 1,
    );
    expect(topic("nf").priority!.score).toBeCloseTo(
      0.5 * 0.5 + 0.3 * (1 / 3) + 0.2 * (18 / 26),
    );
    expect(result.topics.map((t) => t.topicId)).toEqual(["acid", "nf"]);
  });

  it("counts only papers that have reviewed questions", () => {
    const undated = analysePapers({
      papers: [paper("a", null), paper("b", null), paper("c", null)],
      questions: [question("x", "a", "Joins"), question("y", "b", "Joins")],
      matches: [
        { questionId: "x", topicId: "joins", manual: false },
        { questionId: "y", topicId: "joins", manual: false },
      ],
      pairs: [],
    });
    // Only two of the three papers have questions, so they alone count.
    expect(undated.paperCount).toBe(2);
    expect(undated.enoughEvidence).toBe(false);
    expect(undated.topics[0].priority).toBeNull();
  });

  it("withholds the priority until enough papers are reviewed", () => {
    const few = analysePapers({
      papers: papers.slice(0, 2),
      questions: questions.slice(0, 2),
      matches: matches.slice(0, 2),
      pairs: [],
    });
    expect(few.enoughEvidence).toBe(false);
    expect(few.topics[0]).toMatchObject({
      topicId: "acid",
      paperCount: 2,
      priority: null,
    });
  });

  it("scores from frequency alone when papers have no dates or marks", () => {
    const plain = analysePapers({
      papers: [paper("a", null), paper("b", null), paper("c", null)],
      questions: [
        question("x", "a", "Joins"),
        question("y", "b", "Joins"),
        question("z", "c", "Views"),
      ],
      matches: [
        { questionId: "x", topicId: "joins", manual: false },
        { questionId: "y", topicId: "joins", manual: false },
        { questionId: "z", topicId: "views", manual: false },
      ],
      pairs: [],
    });
    expect(plain.topics[0]).toMatchObject({
      topicId: "joins",
      priority: { frequency: 2 / 3, recency: null, marks: null },
    });
    expect(plain.topics[0].priority!.score).toBeCloseTo(2 / 3);
  });
});
