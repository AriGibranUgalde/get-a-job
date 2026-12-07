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
  it("does not claim a country the listing does not show", async () => {
    vi.stubEnv("JOOBLE_KEYS", '{"MX":"k"}');
    const listing = { id: 1, title: "Accountant", location: "Nashville, TN", link: "https://jooble.org/x" };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ jobs: [listing] }))));
    const jobs = await jooble.search({ ...criteria, terms: ["Accountant"] }, new AbortController().signal);
    expect(jobs.map((job) => job.countries)).toEqual([[]]);
    expect(filterJobs(jobs, criteria)).toEqual([]);
  });
});
