import { beforeEach, describe, expect, it, vi } from "vitest";

const chatJson = vi.fn();
vi.mock("@/lib/ai/groq", async (original) => ({ ...(await original<object>()), chatJson }));

const { readProfile } = await import("@/lib/ai/profile");
const { scoreJobs } = await import("@/lib/ai/score");
const { excerpt } = await import("@/lib/jobs/excerpt");
const { dedupe, rankLocally } = await import("@/lib/jobs/match");

const profile = { title: "Contadora", relatedTitles: [], yearsExperience: 4, skills: [], languages: [], country: "MX" };
const intro = "Somos una empresa líder con requirements de color. ".repeat(30);

beforeEach(() => {
  chatJson.mockReset().mockResolvedValue({ ...profile, scores: [] });
});

describe("scoring quality", () => {
  it("sends the requirements instead of the company introduction", () => {
    expect(excerpt(`${intro}Responsibilities: cerrar. REQUISITOS: cédula`)).toBe("REQUISITOS: cédula");
    expect(excerpt(`${intro}What you’ll do Collaborate`)).toBe("What you’ll do Collaborate");
    expect(excerpt(intro)).toBe(intro.slice(0, 600));
    expect(excerpt(`Requirements ${"x".repeat(900)}`)).toHaveLength(600);
  });
  it("forbids invented gaps and preferences", async () => {
    await scoreJobs(profile, [], "es");
    expect(chatJson.mock.lastCall?.[0].system).toContain("only requirements written in the job text");
  });
  it("asks the profile to keep degrees and licences", async () => {
    await readProfile("cv");
    expect(chatJson.mock.lastCall?.[0].system).toContain("Begin with every degree and professional licence");
  });
  it("merges a remote listing published with different place lists", () => {
    const job = (id: string, location: string, mode: "remote" | "onsite") => ({
      id, source: "s", title: "Developer", company: "Acme", url: "https://a.com", location, countries: [], mode,
      minYears: null, publishedAt: null, description: "",
    });
    expect(dedupe([job("a", "Americas", "remote"), job("b", "Mexico, Peru", "remote")])).toHaveLength(1);
    expect(dedupe([job("a", "Puebla", "onsite"), job("b", "Toluca", "onsite")])).toHaveLength(2);
    expect(dedupe([job("a", "Puebla", "remote"), job("b", "Puebla", "onsite")])).toHaveLength(2);
  });
  it("ranks by skills once two title words match", () => {
    const job = (id: string, title: string, description: string) => ({
      id, source: "s", title, company: "Acme", url: "https://a.com", location: "", countries: [], mode: null,
      minYears: null, publishedAt: null, description,
    });
    const wanted = { ...profile, title: "Backend Developer", relatedTitles: ["Full Stack Developer"], skills: ["Django"] };
    const ranked = rankLocally(
      [job("java", "Full Stack Backend Developer", "Java"), job("django", "Backend Developer", "Django")],
      { profile: wanted, modes: [], country: "", region: "", locale: "es", terms: [] },
    );
    expect(ranked.map((item) => item.id)).toEqual(["django", "java"]);
  });
});
