import { afterEach, describe, expect, it, vi } from "vitest";
import { filterJobs } from "@/lib/jobs/match";
import { jooble } from "@/lib/sources/jooble";
import type { Criteria } from "@/lib/types";

const criteria: Criteria = {
  profile: { title: "Contador", relatedTitles: [], yearsExperience: 1, skills: [], languages: [], country: "MX" },
  modes: [], country: "MX", region: "", locale: "es", terms: ["Contador"],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("jooble key", () => {
  it("uses a key pasted on its own only for the United States index", async () => {
    vi.stubEnv("JOOBLE_KEYS", "00000000-test-key");
    const fetch = vi.fn(async () => new Response('{"jobs":[]}'));
    vi.stubGlobal("fetch", fetch);
    expect(await jooble.search(criteria, new AbortController().signal)).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
    await jooble.search({ ...criteria, country: "US" }, new AbortController().signal);
    expect(String((fetch.mock.calls[0] as unknown[])[0])).toBe("https://jooble.org/api/00000000-test-key");
  });
  it("asks each country on its own site and trusts that site's country", async () => {
    vi.stubEnv("JOOBLE_KEYS", '{"MX":"k-mx","US":"k-us"}');
    const listing = { id: 1, title: "Contador", location: "Tlaquepaque", link: "https://mx.jooble.org/x" };
    const fetch = vi.fn(async () => new Response(JSON.stringify({ jobs: [listing] })));
    vi.stubGlobal("fetch", fetch);
    const jobs = await jooble.search({ ...criteria, terms: ["Cajero"] }, new AbortController().signal);
    expect(String((fetch.mock.calls[0] as unknown[])[0])).toBe("https://mx.jooble.org/api/k-mx");
    expect(jobs.map((job) => job.countries)).toEqual([["MX"]]);
  });
  it("does not claim the United States for what the general site returns", async () => {
    vi.stubEnv("JOOBLE_KEYS", '{"US":"k-us"}');
    const listing = { id: 2, title: "Accountant", location: "Puerto Rico", link: "https://jooble.org/x" };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ jobs: [listing] }))));
    const american: Criteria = { ...criteria, country: "US", terms: ["Accountant"] };
    const jobs = await jooble.search(american, new AbortController().signal);
    expect(jobs.map((job) => job.countries)).toEqual([[]]);
    expect(filterJobs(jobs, american)).toEqual([]);
  });
});
