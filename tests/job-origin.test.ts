import { afterEach, describe, expect, it, vi } from "vitest";
import { byScoreThenDirect, dedupe, filterJobs } from "@/lib/jobs/match";
import { jooble } from "@/lib/sources/jooble";
import type { Criteria, Job, RankedJob } from "@/lib/types";

const criteria: Criteria = {
  profile: { title: "Origen", relatedTitles: [], yearsExperience: 1, skills: [], languages: [], country: "MX" },
  modes: [], country: "MX", region: "Jalisco", locale: "es", terms: ["Origen"],
};

const job = (id: string, source: string, extra: Partial<RankedJob> = {}): RankedJob => ({
  id, source, title: "Contador", company: "Acme", url: "https://a.com", location: "CDMX", countries: ["MX"],
  mode: null, minYears: null, publishedAt: null, description: "", score: null, reason: null, missing: [], overYears: false,
  ...extra,
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("jooble origin", () => {
  const find = async (...origins: (string | undefined)[]) => {
    vi.stubEnv("JOOBLE_KEYS", '{"MX":"k"}');
    const jobs = origins.map((source, id) => ({ id, title: "Contador", link: `https://mx.jooble.org/${id}`, source }));
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ jobs }))));
    return jooble.search({ ...criteria, terms: [`origen ${origins.join(" ")}`] }, new AbortController().signal);
  };

  it("drops sites that put a sign-up wall or sell services", async () => {
    const jobs = await find("jobleads.com", "Cronoshare.com.mx", "mx.jobleads.com", "computrabajo.com.mx", "notjobleads.com");
    expect(jobs.map(({ source }) => source)).toEqual(["computrabajo.com.mx", "notjobleads.com"]);
  });

  it("names the original site and says it came through Jooble", async () => {
    const [named, unnamed] = await find("computrabajo.com.mx", undefined);
    expect(named).toMatchObject({ source: "computrabajo.com.mx", via: "Jooble" });
    expect(unnamed.source).toBe("Jooble");
    expect(unnamed.via).toBeUndefined();
  });

  it("still trusts the region Jooble already searched", async () => {
    const jobs = await find("computrabajo.com.mx");
    expect(filterJobs(jobs, criteria)).toHaveLength(1);
  });
});

describe("direct company postings", () => {
  const through = job("j", "computrabajo.com.mx", { via: "Jooble" });
  const direct = job("g", "Greenhouse");

  it("replaces an aggregator copy of the same vacancy", () => {
    expect(dedupe([through, direct]).map(({ id }) => id)).toEqual(["g"]);
    expect(dedupe([direct, through]).map(({ id }) => id)).toEqual(["g"]);
  });

  it("goes first unless the AI scored another one higher", () => {
    const best = job("best", "Jooble", { score: 90 });
    const tie = job("tie", "Lever", { score: 40 });
    const low = job("low", "Jooble", { score: 40 });
    const sorted = [through, low, direct, tie, best].sort(byScoreThenDirect);
    expect(sorted.map(({ id }) => id)).toEqual(["best", "tie", "low", "g", "j"]);
  });
});
