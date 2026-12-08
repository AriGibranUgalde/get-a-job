import { describe, expect, it } from "vitest";
import { screenAt } from "@/lib/client/history";

describe("screenAt", () => {
  it("returns the screen saved in the history entry", () => {
    expect(screenAt({ screen: "cv", __NA: true }, false)).toBe("cv");
    expect(screenAt({ screen: "profile" }, false)).toBe("profile");
    expect(screenAt({ screen: "results" }, true)).toBe("results");
  });

  it("shows the profile when the results are gone", () => {
    expect(screenAt({ screen: "results" }, false)).toBe("profile");
  });

  it("starts at home for entries without a known screen", () => {
    for (const state of [null, undefined, "cv", { __NA: true }, { screen: "admin" }]) {
      expect(screenAt(state, true)).toBe("home");
    }
  });
});
