import { describe, expect, it } from "vitest";

import { estimateTopic, remainingMinutes } from "./estimate";

describe("estimateTopic", () => {
  it("builds a range from visible reasons", () => {
    const estimate = estimateTopic({
      pages: 4,
      familiarity: "new",
      priority: 1,
      override: null,
    });
    // (45 + 24 + 30) × 1.5 = 148.5 → 150
    expect(estimate).toEqual({
      minutes: 150,
      low: 115,
      high: 190,
      source: "estimated",
      reasons: [
        "45 min to learn a topic",
        "+24 min for 4 pages of your material",
        "+30 min of practice, as past papers ask it often",
        "×1.5 because you marked it “new to me”",
      ],
    });
  });

  it("caps the time added for long material", () => {
    expect(
      estimateTopic({
        pages: 200,
        familiarity: null,
        priority: null,
        override: null,
      }).minutes,
    ).toBe(105);
  });

  it("uses the student's own estimate as is", () => {
    expect(
      estimateTopic({
        pages: 9,
        familiarity: "new",
        priority: 1,
        override: 32,
      }),
    ).toMatchObject({
      minutes: 30,
      low: 30,
      high: 30,
      source: "yours",
    });
  });
});

describe("remainingMinutes", () => {
  it("subtracts time studied, keeping a little for unfinished topics", () => {
    expect(remainingMinutes(90, "not_started", 0)).toBe(90);
    expect(remainingMinutes(90, "learning", 60)).toBe(30);
    expect(remainingMinutes(90, "learning", 120)).toBe(15);
    expect(remainingMinutes(90, "done", 0)).toBe(0);
  });
});
