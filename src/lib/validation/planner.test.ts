import { describe, expect, it } from "vitest";

import {
  availabilitySchema,
  estimateOverrideSchema,
  examDateSchema,
} from "./planner";

describe("availabilitySchema", () => {
  it("turns hours into minutes rounded to 5", () => {
    const parsed = availabilitySchema.parse({
      minutesByWeekday: ["1.5", "0", "2", "2", "0.33", "4", "4"],
      unavailableDates: ["2026-12-25"],
    });
    expect(parsed.minutesByWeekday).toEqual([90, 0, 120, 120, 20, 240, 240]);
  });

  it("rejects negative or impossible hours and missing days", () => {
    expect(
      availabilitySchema.safeParse({
        minutesByWeekday: ["-1", "0", "0", "0", "0", "0", "0"],
        unavailableDates: [],
      }).success,
    ).toBe(false);
    expect(
      availabilitySchema.safeParse({
        minutesByWeekday: ["20", "0", "0", "0", "0", "0", "0"],
        unavailableDates: [],
      }).success,
    ).toBe(false);
    expect(
      availabilitySchema.safeParse({
        minutesByWeekday: ["1", "1"],
        unavailableDates: [],
      }).success,
    ).toBe(false);
  });
});

describe("examDateSchema", () => {
  it("clears with an empty value and rejects bad dates", () => {
    expect(examDateSchema.parse("")).toBeNull();
    expect(examDateSchema.parse("2027-01-10")).toBe("2027-01-10");
    expect(examDateSchema.safeParse("2027-02-30").success).toBe(false);
  });
});

describe("estimateOverrideSchema", () => {
  it("accepts whole minutes in range or empty", () => {
    expect(estimateOverrideSchema.parse("")).toBeNull();
    expect(estimateOverrideSchema.parse("90")).toBe(90);
    expect(estimateOverrideSchema.safeParse("2").success).toBe(false);
    expect(estimateOverrideSchema.safeParse("12.5").success).toBe(false);
  });
});
