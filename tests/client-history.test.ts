import { describe, expect, it } from "vitest";
import { screenAt, urlOf } from "@/lib/client/history";

describe("screen addresses", () => {
  it("gives each step its own address and reads it back", () => {
    expect(["cv", "profile", "results"].map((step) => urlOf(step as "cv", "/"))).toEqual(["/", "/#perfil", "/#vacantes"]);
    expect(screenAt("", false)).toBe("cv");
    expect(screenAt("#perfil", false)).toBe("profile");
    expect(screenAt("#vacantes", true)).toBe("results");
  });

  it("shows the profile when the results are gone", () => {
    expect(screenAt("#vacantes", false)).toBe("profile");
  });

  it("starts at the CV for unknown addresses", () => {
    expect(screenAt("#admin", true)).toBe("cv");
  });
});
