import { describe, expect, it } from "vitest";
import { countryOptions } from "@/lib/client/countries";
import { draftFromProfile, emptyDraft, searchRequest } from "@/lib/client/profile";

describe("searchRequest", () => {
  it("bounds what the form sends", () => {
    const { profile, modes, region } = searchRequest(
      { ...emptyDraft, title: "  Diseñadora ", yearsExperience: "99", skills: "Figma, , CSS;HTML", relatedTitles: "a,b,c,d,e,f", country: "MX", modes: ["onsite", "remote"], region: " Jalisco " },
      "es",
    );
    expect(profile).toEqual({ title: "Diseñadora", relatedTitles: ["a", "b", "c", "d", "e"], yearsExperience: 60, skills: ["Figma", "CSS", "HTML"], languages: [], country: "MX" });
    expect(modes).toEqual(["remote", "onsite"]);
    expect(region).toBe("Jalisco");
  });

  it("keeps the detected country when the search country changes", () => {
    const draft = draftFromProfile(emptyDraft, { title: "Dev", relatedTitles: [], yearsExperience: 3, skills: ["Go"], languages: [], country: "MX" });
    expect(draft.country).toBe("MX");
    const request = searchRequest({ ...draft, country: "CL" }, "en");
    expect(request.country).toBe("CL");
    expect(request.profile.country).toBe("MX");
  });

  it("keeps the selected country when the CV has none", () => {
    const profile = { title: "Abogada", relatedTitles: [], yearsExperience: 3, skills: [], languages: [], country: "" };
    expect(draftFromProfile({ ...emptyDraft, country: "AR" }, profile).country).toBe("AR");
    expect(draftFromProfile(emptyDraft, profile).country).toBe("");
    expect(draftFromProfile({ ...emptyDraft, country: "AR" }, { ...profile, country: "CL" }).country).toBe("CL");
  });
});

describe("countryOptions", () => {
  it("lists real countries by localized name", () => {
    const codes = countryOptions("es").map((option) => option.code);
    expect(codes).toEqual(expect.arrayContaining(["MX", "US", "AR"]));
    expect(codes).not.toContain("EU");
    expect(codes).not.toContain("ZZ");
    expect(countryOptions("es").find((option) => option.code === "MX")?.name).toBe("México");
  });
});
