import { describe, expect, it } from "vitest";

import {
  addDays,
  dayLabel,
  daysBetween,
  formatMinutes,
  isIsoDate,
  relativeDays,
  todayIn,
  weekdayIndex,
} from "./dates";

describe("dates", () => {
  it("does calendar arithmetic without time-zone drift", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-28", 1)).toBe("2027-03-29");
    expect(daysBetween("2026-12-19", "2027-01-04")).toBe(16);
    expect(weekdayIndex("2027-01-04")).toBe(0);
    expect(weekdayIndex("2027-01-10")).toBe(6);
  });

  it("validates dates", () => {
    expect(isIsoDate("2027-02-28")).toBe(true);
    expect(isIsoDate("2027-02-30")).toBe(false);
    expect(isIsoDate("27-02-01")).toBe(false);
  });

  it("finds today in the student's time zone", () => {
    const lateUtc = new Date("2026-12-19T20:00:00Z");
    expect(todayIn("Asia/Kolkata", lateUtc)).toBe("2026-12-20");
    expect(todayIn("America/New_York", lateUtc)).toBe("2026-12-19");
  });

  it("labels days and durations for people", () => {
    expect(dayLabel("2026-12-19", "2026-12-19")).toBe("Today");
    expect(dayLabel("2026-12-20", "2026-12-19")).toBe("Tomorrow");
    expect(dayLabel("2026-12-22", "2026-12-19")).toBe("Tue 22 Dec");
    expect(dayLabel("2027-01-04", "2026-12-19")).toBe("Mon 4 Jan 2027");
    expect(relativeDays("2027-01-04", "2026-12-19")).toBe("in 16 days");
    expect(formatMinutes(90)).toBe("1 h 30 min");
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(120)).toBe("2 h");
  });
});
