import { describe, expect, it } from "vitest";

import { periodSchema, subjectSchema } from "./academic";
import { credentialsSchema } from "./auth";

describe("subjectSchema", () => {
  it("trims values and turns empty optional fields into undefined/null", () => {
    const result = subjectSchema.parse({
      name: "  Database Systems ",
      code: "   ",
      description: "",
      periodId: "",
    });
    expect(result).toEqual({
      name: "Database Systems",
      code: undefined,
      description: undefined,
      periodId: null,
    });
  });

  it("rejects a blank name", () => {
    const result = subjectSchema.safeParse({ name: "   " });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["name"]);
  });

  it("rejects a malformed semester id", () => {
    const result = subjectSchema.safeParse({ name: "DBMS", periodId: "abc" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["periodId"]);
  });

  it("accepts a valid semester id", () => {
    const id = "6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";
    expect(subjectSchema.parse({ name: "DBMS", periodId: id }).periodId).toBe(
      id,
    );
  });
});

describe("periodSchema", () => {
  it("accepts a name with no dates", () => {
    expect(
      periodSchema.parse({ name: "Semester 5", startsOn: "", endsOn: "" }),
    ).toEqual({
      name: "Semester 5",
      startsOn: undefined,
      endsOn: undefined,
    });
  });

  it("rejects an end date before the start date", () => {
    const result = periodSchema.safeParse({
      name: "Semester 5",
      startsOn: "2026-08-01",
      endsOn: "2026-07-31",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["endsOn"]);
  });

  it("accepts a single-day period", () => {
    const parsed = periodSchema.parse({
      name: "Exam week",
      startsOn: "2026-12-01",
      endsOn: "2026-12-01",
    });
    expect(parsed.endsOn).toBe("2026-12-01");
  });
});

describe("credentialsSchema", () => {
  it("normalises the email", () => {
    const parsed = credentialsSchema.parse({
      email: "  Student@Example.COM ",
      password: "correct horse",
    });
    expect(parsed.email).toBe("student@example.com");
  });

  it("rejects short passwords", () => {
    expect(
      credentialsSchema.safeParse({ email: "a@b.co", password: "short" })
        .success,
    ).toBe(false);
  });
});
