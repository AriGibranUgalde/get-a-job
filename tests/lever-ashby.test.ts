import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "@/lib/jobs/run";
import { ashby } from "@/lib/sources/ashby";
import { lever } from "@/lib/sources/lever";
import type { Criteria } from "@/lib/types";

const criteria: Criteria = {
  profile: { title: "Developer", relatedTitles: [], yearsExperience: 3, skills: [], languages: [], country: "MX" },
  modes: [], country: "MX", region: "", locale: "es", terms: ["developer"],
};
const signal = new AbortController().signal;

const answerFirst = (data: unknown) => {
  let calls = 0;
  vi.stubGlobal("fetch", vi.fn(async () => (calls++ === 0 ? new Response(JSON.stringify(data)) : new Response("", { status: 404 }))));
};
const failAll = () => vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));

beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

describe("lever", () => {
  const posting = {
    id: "b38a", text: "Developer", hostedUrl: "https://jobs.lever.co/ciandt/b38a", country: "BR", workplaceType: "remote",
    categories: { location: "Brazil", allLocations: ["Brazil"] }, createdAt: 1796664137000,
    descriptionPlain: "Build\n", lists: [{ text: "Requirements", content: "<li>3 years of experience</li>" }],
  };
  it("maps a listing and survives a company that is gone", async () => {
    answerFirst([posting]);
    expect(await lever.search(criteria, signal)).toEqual([
      {
        id: "lever:b38a", source: "Lever", title: "Developer", company: "CI&T", url: "https://jobs.lever.co/ciandt/b38a",
        location: "Brazil", countries: ["BR"], mode: "remote", minYears: 3, publishedAt: "2026-12-07T17:22:17.000Z",
        description: "Build Requirements 3 years of experience",
      },
    ]);
  });
  it("leaves the country open when the posting covers several places", async () => {
    answerFirst([
      { ...posting, id: "a", categories: { location: "London", allLocations: ["London", "Stockholm"] } },
      { ...posting, id: "b", categories: { location: "Canada, Europe, South America" } },
      { ...posting, id: "c", country: null, workplaceType: "unspecified" },
    ]);
    const jobs = await lever.search(criteria, signal);
    expect(jobs.map((job) => job.countries)).toEqual([[], [], []]);
    expect(jobs[0].location).toBe("London; Stockholm");
    expect(jobs[2].mode).toBeNull();
  });
  it("drops unsafe links", async () => {
    answerFirst([{ ...posting, hostedUrl: "javascript:alert(1)" }]);
    expect(await lever.search(criteria, signal)).toEqual([]);
  });
  it("fails only when every company fails", async () => {
    failAll();
    await expect(lever.search(criteria, signal)).rejects.toThrow();
  });
});

describe("ashby", () => {
  const job = {
    id: "685c", title: "Developer", jobUrl: "https://jobs.ashbyhq.com/addi/685c", location: "Bogotá", workplaceType: "Hybrid",
    isRemote: true, isListed: true, publishedAt: "2026-11-19T09:41:45.910+00:00",
    address: { postalAddress: { addressCountry: "Colombia" } },
    secondaryLocations: [{ location: "Mexico City", address: { postalAddress: { addressCountry: "Mexico" } } }],
    descriptionPlain: "3 years of experience\n\nBuild",
  };
  it("maps a listing and survives a company that is gone", async () => {
    answerFirst({ jobs: [job] });
    expect(await ashby.search(criteria, signal)).toEqual([
      {
        id: "ashby:685c", source: "Ashby", title: "Developer", company: "Addi", url: "https://jobs.ashbyhq.com/addi/685c",
        location: "Bogotá; Mexico City", countries: ["CO", "MX"], mode: "hybrid", minYears: 3,
        publishedAt: "2026-11-19T09:41:45.910Z", description: "3 years of experience Build",
      },
    ]);
  });
  it("leaves the country open for regions and falls back to isRemote", async () => {
    answerFirst({
      jobs: [
        { ...job, id: "a", location: "The Americas", secondaryLocations: [], workplaceType: null },
        { ...job, id: "b", address: null },
      ],
    });
    const jobs = await ashby.search(criteria, signal);
    expect(jobs.map((found) => found.countries)).toEqual([[], []]);
    expect(jobs[0].mode).toBe("remote");
  });
  it("omits unlisted jobs and unsafe links", async () => {
    answerFirst({ jobs: [{ ...job, isListed: false }, { ...job, jobUrl: "javascript:alert(1)" }, { ...job, jobUrl: "" }] });
    expect(await ashby.search(criteria, signal)).toEqual([]);
  });
  it("fails only when every company fails", async () => {
    failAll();
    await expect(ashby.search(criteria, signal)).rejects.toThrow();
  });
});
