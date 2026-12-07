import { describe, expect, it } from "vitest";
import { externalLinks } from "@/lib/jobs/links";
import { dedupe, filterJobs, rankLocally } from "@/lib/jobs/match";
import type { Criteria, Job } from "@/lib/types";

const job = (over: Partial<Job>): Job => ({
  id: "1", source: "s", title: "React Developer", company: "Acme", url: "https://a.com", location: "", countries: [],
  mode: null, minYears: null, publishedAt: null, description: "", ...over,
});
const criteria: Criteria = {
  profile: { title: "Desarrollador React", relatedTitles: ["Frontend Developer"], yearsExperience: 3, skills: ["TypeScript", "C++"], languages: [], country: "MX" },
  modes: ["hybrid", "onsite"], country: "MX", region: "Jalisco", locale: "es", terms: ["Desarrollador React", "React Developer"],
};
const ids = (jobs: { id: string }[]) => jobs.map((item) => item.id);

describe("match", () => {
  it("merges the same listing from two sources", () => {
    const jobs = [job({ id: "a", company: "Acmé", location: "CDMX" }), job({ id: "b", company: "ACME", location: "cdmx" })];
    expect(ids(dedupe(jobs))).toEqual(["a"]);
  });
  it("filters by mode and country but keeps unknowns", () => {
    const jobs = [
      job({ id: "unknown" }),
      job({ id: "remote", mode: "remote" }),
      job({ id: "chile", countries: ["CL"] }),
      job({ id: "mexico", countries: ["MX"], mode: "hybrid" }),
    ];
    expect(ids(filterJobs(jobs, criteria))).toEqual(["unknown", "mexico"]);
  });
  it("filters by region only when the listing names a place", () => {
    const jobs = [
      job({ id: "monterrey", mode: "onsite", location: "Monterrey, Nuevo León" }),
      job({ id: "gdl", mode: "onsite", location: "Guadalajara, Jalisco" }),
      job({ id: "country-only", mode: "onsite", location: "Mexico" }),
      job({ id: "blank", mode: "onsite" }),
    ];
    expect(ids(filterJobs(jobs, criteria))).toEqual(["gdl", "country-only", "blank"]);
    expect(ids(filterJobs([job({ id: "r", mode: "remote", location: "Monterrey" })], { ...criteria, modes: [] }))).toEqual(["r"]);
  });
  it("drops unrelated listings and ranks over-experience lower", () => {
    const ranked = rankLocally(
      [
        job({ id: "nurse", title: "Nurse", description: "Hospital" }),
        job({ id: "senior", minYears: 8, countries: ["MX"] }),
        job({ id: "fit", minYears: 2, countries: ["MX"] }),
        job({ id: "skill", title: "Engineer", description: "We use C++.", countries: ["MX"] }),
      ],
      criteria,
    );
    expect(ids(ranked)).toEqual(["fit", "senior", "skill"]);
    expect(ranked[1].overYears).toBe(true);
    expect(ranked[0]).toMatchObject({ score: null, reason: null, missing: [] });
  });
  it("builds search links for sites that are not scraped", () => {
    const links = externalLinks(criteria);
    const find = (name: string) => links.find((link) => link.name === name)?.url;
    expect(find("LinkedIn")).toContain("keywords=Desarrollador+React");
    expect(find("LinkedIn")).toContain("f_WT=3%2C1");
    expect(find("Workana")).toBe("https://www.workana.com/jobs?query=Desarrollador+React");
  });
});
