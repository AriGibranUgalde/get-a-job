import { describe, expect, it, vi } from "vitest";

const scoreJobs = vi.fn(async () => []);
vi.mock("@/lib/ai/score", () => ({ scoreJobs }));
vi.mock("@/lib/ai/terms", () => ({ searchTerms: async (title: string) => [title] }));
vi.mock("@/lib/limits", () => ({ allowAi: async () => false }));
vi.mock("@/lib/sources", () => ({
  sources: [
    {
      name: "s",
      search: async () => [
        { id: "s:1", source: "s", title: "Contador", company: "c", url: "https://a.com", location: "", countries: [], mode: null, minYears: null, publishedAt: null, description: "" },
      ],
    },
  ],
}));

const { search } = await import("@/lib/jobs/search");

describe("global scoring quota", () => {
  it("keeps searching without scores when the daily cap is used up", async () => {
    const profile = { title: "Contador", relatedTitles: [], yearsExperience: 1, skills: [], languages: [], country: "" };
    const result = await search({ profile, modes: [], country: "", region: "", locale: "es" });
    expect(result.jobs).toHaveLength(1);
    expect(result.warnings).toEqual([{ code: "ai_unavailable", detail: "quota" }]);
    expect(scoreJobs).not.toHaveBeenCalled();
  });
});
