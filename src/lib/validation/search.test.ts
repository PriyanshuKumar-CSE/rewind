import { describe, expect, it } from "vitest";

import { MAX_QUERY_LENGTH, parseSearchParams } from "./search";

const SUBJECT = "6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f";

describe("parseSearchParams", () => {
  it("reads the query and valid filters", () => {
    expect(
      parseSearchParams({
        q: "  lossless   join ",
        subject: SUBJECT,
        kind: "pyq",
      }),
    ).toEqual({ query: "lossless join", subjectId: SUBJECT, kind: "pyq" });
  });

  it("drops invalid filters instead of failing", () => {
    expect(
      parseSearchParams({ q: "x", subject: "not-a-uuid", kind: "secret" }),
    ).toEqual({ query: "x", subjectId: null, kind: null });
  });

  it("handles missing and repeated parameters", () => {
    expect(parseSearchParams({})).toEqual({
      query: "",
      subjectId: null,
      kind: null,
    });
    expect(parseSearchParams({ q: ["first", "second"] }).query).toBe("first");
  });

  it("caps very long queries", () => {
    const { query } = parseSearchParams({ q: "a".repeat(1000) });
    expect(query).toHaveLength(MAX_QUERY_LENGTH);
  });
});
