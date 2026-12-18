import { describe, expect, it } from "vitest";

import { HOME_PATH, safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/planner")).toBe("/planner");
    expect(safeNext("/search?q=deadlock")).toBe("/search?q=deadlock");
  });

  it("falls back home for anything else", () => {
    for (const value of [
      null,
      "",
      "planner",
      "//evil.com",
      "/\\evil.com",
      "https://evil.com",
      "/login",
      "/",
      "/x\n",
      "/" + "a".repeat(400),
    ]) {
      expect(safeNext(value)).toBe(HOME_PATH);
    }
  });
});
