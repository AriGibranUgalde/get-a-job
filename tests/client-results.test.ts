import { describe, expect, it, vi } from "vitest";
import { scoreJobs } from "@/lib/ai/score";
import { groupJobs, preview, SCORED_LIMIT } from "@/lib/client/results";
import type { RankedJob } from "@/lib/types";

const chatJson = vi.hoisted(() => vi.fn(async (_options: { user: string }) => ({ scores: [] })));
vi.mock("@/lib/ai/groq", () => ({ chatJson }));

const job = (id: string, score: number | null) => ({ id, score, title: id, company: "", description: "" }) as RankedJob;

describe("groupJobs", () => {
  it("separates rated from unrated and keeps the order", () => {
    const { rated, unrated } = groupJobs([job("a", 80), job("b", 0), job("c", null), job("d", null)]);
    expect(rated.map(({ id }) => id)).toEqual(["a", "b"]);
    expect(unrated.map(({ id }) => id)).toEqual(["c", "d"]);
  });

  it("tells the same limit the scorer applies", async () => {
    const jobs = Array.from({ length: SCORED_LIMIT + 5 }, (_, index) => job(String(index), null));
    await scoreJobs({ title: "Dev", relatedTitles: [], yearsExperience: 1, skills: [], languages: [], country: "" }, jobs, "es");
    expect(JSON.parse(chatJson.mock.calls[0][0].user).jobs).toHaveLength(SCORED_LIMIT);
  });
});

describe("preview", () => {
  it("leaves short text alone", () => {
    expect(preview("Guadalajara, Jalisco, Mexico")).toBeNull();
  });

  it("cuts a long list between items", () => {
    const places = Array.from({ length: 20 }, (_, index) => `Country ${index}`).join(", ");
    expect(preview(places, 30)).toBe("Country 0, Country 1…");
  });

  it("cuts text without separators at the limit", () => {
    expect(preview("x".repeat(100), 10)).toBe(`${"x".repeat(10)}…`);
  });
});
