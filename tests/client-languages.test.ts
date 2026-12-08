import { describe, expect, it } from "vitest";
import { addLanguage, languageChoices, MAX_LANGUAGES, uniqueLanguages } from "@/lib/client/languages";
import { draftFromProfile, emptyDraft, searchRequest } from "@/lib/client/profile";
import { suggest } from "@/lib/client/places";

describe("language chips", () => {
  it("does not repeat a language written another way", () => {
    expect(uniqueLanguages(["Inglés", "English", "ingles", "Inglés (B2)", "Español", "castellano"])).toEqual(["Inglés", "Español"]);
    expect(addLanguage(["Deutsch"], "alemán", "es")).toEqual(["Deutsch"]);
  });

  it("keeps unlisted languages, trimmed and bounded", () => {
    expect(addLanguage([], "  Lengua de Señas Mexicana ", "es")).toEqual(["Lengua de Señas Mexicana"]);
    expect(addLanguage([], "x".repeat(90), "es")[0]).toHaveLength(80);
    expect(addLanguage(["Zapoteco"], "ZAPOTECO", "es")).toEqual(["Zapoteco"]);
    expect(addLanguage([], "   ", "es")).toEqual([]);
  });

  it("stops at the limit", () => {
    const full = Array.from({ length: MAX_LANGUAGES }, (_, index) => `L${index}`);
    expect(addLanguage(full, "Inglés", "es")).toEqual(full);
  });

  it("searches localized names without accents and leaves out the chosen ones", () => {
    const search = (query: string, chosen: string[] = []) =>
      suggest(languageChoices(chosen, "es"), query).map((option) => option.value.toLowerCase());
    expect(search("aleman")).toEqual(["alemán"]);
    expect(search("german")).toEqual(["alemán"]);
    expect(search("aleman", ["German"])).toEqual([]);
  });

  it("fills the draft from the CV and sends an array", () => {
    const profile = { title: "Dev", relatedTitles: [], yearsExperience: 2, skills: [], languages: ["English", "Inglés", "Español"], country: "MX" };
    const draft = draftFromProfile(emptyDraft, profile);
    expect(draft.languages).toEqual(["English", "Español"]);
    expect(searchRequest(draft, "es").profile.languages).toEqual(["English", "Español"]);
  });
});
