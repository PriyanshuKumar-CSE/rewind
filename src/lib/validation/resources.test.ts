import { describe, expect, it } from "vitest";

import { resourceDetailsSchema } from "./resources";

describe("resourceDetailsSchema", () => {
  it("trims the title and treats an empty subject as unfiled", () => {
    expect(
      resourceDetailsSchema.parse({
        title: "  Unit 3 notes ",
        kind: "notes",
        subjectId: "",
      }),
    ).toEqual({ title: "Unit 3 notes", kind: "notes", subjectId: null });
  });

  it("rejects an unknown kind", () => {
    const result = resourceDetailsSchema.safeParse({
      title: "x",
      kind: "video",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["kind"]);
  });

  it("rejects a blank title", () => {
    expect(
      resourceDetailsSchema.safeParse({ title: "  ", kind: "pyq" }).success,
    ).toBe(false);
  });
});
