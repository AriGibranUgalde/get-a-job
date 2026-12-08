import { describe, expect, it } from "vitest";
import { leaveLanguage } from "@/lib/client/languages";

describe("leaving the languages field", () => {
  it("drops text that is only half typed", () => {
    expect(leaveLanguage(["Español"], "ale", "es")).toEqual(["Español"]);
    expect(leaveLanguage([], "x", "es")).toEqual([]);
  });
  it("keeps a complete language name, written any way", () => {
    expect(leaveLanguage(["Español"], "aleman", "es")).toEqual(["Español", "Alemán"]);
    expect(leaveLanguage([], "English", "es")).toEqual(["Inglés"]);
  });
  it("does not repeat one already chosen", () => {
    expect(leaveLanguage(["Inglés"], "ingles", "es")).toEqual(["Inglés"]);
  });
});
