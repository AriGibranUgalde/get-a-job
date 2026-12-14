import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/sources", () => ({
  sources: [
    {
      name: "s",
      search: async () =>
        Array.from({ length: 200 }, (_, i) => ({
          id: `s:${i}`, source: "s", title: "Developer", company: `c${i}`, url: "https://a.com", location: "", countries: [],
          mode: null, minYears: null, publishedAt: null, description: "x".repeat(9000),
        })),
    },
  ],
}));

const { search } = await import("@/lib/jobs/search");

describe("search response size", () => {
  it("returns at most 60 listings with short descriptions", async () => {
    const profile = { title: "Developer", relatedTitles: [], yearsExperience: 1, skills: [], languages: [], country: "" };
    const { jobs } = await search({ profile, modes: [], country: "", region: "", locale: "es" });
    expect(jobs).toHaveLength(60);
    expect(Math.max(...jobs.map((job) => job.description.length))).toBe(2000);
  });
});
