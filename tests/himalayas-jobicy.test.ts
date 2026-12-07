import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "@/lib/jobs/run";
import { himalayas } from "@/lib/sources/himalayas";
import { jobicy } from "@/lib/sources/jobicy";
import type { Criteria } from "@/lib/types";

const criteria: Criteria = {
  profile: { title: "Developer", relatedTitles: [], yearsExperience: 3, skills: [], languages: [], country: "MX" },
  modes: [], country: "MX", region: "", locale: "es", terms: ["developer"],
};
const signal = new AbortController().signal;
const stub = (data: unknown) => {
  const fetch = vi.fn(async (_url: string) => new Response(JSON.stringify(data)));
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

describe("himalayas", () => {
  const job = {
    guid: "https://himalayas.app/companies/acme/jobs/developer", title: "Developer", companyName: "Acme",
    applicationLink: "https://himalayas.app/companies/acme/jobs/developer?utm_source=api",
    locationRestrictions: ["Mexico", "United States"], pubDate: 1796664137, expiryDate: 4102444800,
    description: "<p>3 years of experience</p>",
  };

  it("maps a listing and searches by term and country", async () => {
    const fetch = stub({ jobs: [job] });
    expect(await himalayas.search(criteria, signal)).toEqual([
      {
        id: "himalayas:https://himalayas.app/companies/acme/jobs/developer", source: "Himalayas", title: "Developer",
        company: "Acme", url: "https://himalayas.app/companies/acme/jobs/developer?utm_source=api",
        location: "Mexico, United States", countries: ["MX", "US"], mode: "remote", minYears: 3,
        publishedAt: "2026-12-07T17:22:17.000Z", description: "3 years of experience",
      },
    ]);
    expect(fetch.mock.calls[0][0]).toBe("https://himalayas.app/jobs/api/search?q=developer&country=MX");
  });
  it("omits an empty country", async () => {
    const fetch = stub({ jobs: [] });
    await himalayas.search({ ...criteria, country: "" }, signal);
    expect(fetch.mock.calls[0][0]).toBe("https://himalayas.app/jobs/api/search?q=developer");
  });
  it("drops unsafe, empty and expired listings", async () => {
    stub({ jobs: [{ ...job, applicationLink: "javascript:alert(1)" }, { ...job, applicationLink: "" }, { ...job, expiryDate: 1 }] });
    expect(await himalayas.search(criteria, signal)).toEqual([]);
  });
});

describe("jobicy", () => {
  const job = {
    id: 7, url: "https://jobicy.com/jobs/7-developer", jobTitle: "Developer &#8211; API", companyName: "Acme &amp; Co",
    jobGeo: "Mexico,  USA", pubDate: "2026-12-07T16:06:13+00:00", jobDescription: "<p>3 years of experience</p>",
  };

  it("maps a listing and searches by tag", async () => {
    const fetch = stub({ jobs: [job] });
    expect(await jobicy.search(criteria, signal)).toEqual([
      {
        id: "jobicy:7", source: "Jobicy", title: "Developer – API", company: "Acme & Co",
        url: "https://jobicy.com/jobs/7-developer", location: "Mexico, USA", countries: ["MX", "US"], mode: "remote",
        minYears: 3, publishedAt: "2026-12-07T16:06:13.000Z", description: "3 years of experience",
      },
    ]);
    expect(fetch.mock.calls[0][0]).toBe("https://jobicy.com/api/jobs?tag=developer&count=50");
  });
  it("leaves countries unknown when a region is listed", async () => {
    stub({ jobs: [{ ...job, jobGeo: "Canada,  Europe,  USA" }] });
    expect((await jobicy.search(criteria, signal))[0]).toMatchObject({ location: "Canada, Europe, USA", countries: [] });
  });
  it("skips terms the API rejects", async () => {
    const fetch = stub({ jobs: [] });
    await jobicy.search({ ...criteria, terms: ["r"] }, signal);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("drops unsafe links", async () => {
    stub({ jobs: [{ ...job, url: "javascript:alert(1)" }, { ...job, url: "" }] });
    expect(await jobicy.search(criteria, signal)).toEqual([]);
  });
});
