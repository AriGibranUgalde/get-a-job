import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ats from "@/config/ats-extra.json";
import { clearCache } from "@/lib/jobs/run";
import { sources } from "@/lib/sources";
import { clearFeeds, teamtailor } from "@/lib/sources/teamtailor";
import { workable } from "@/lib/sources/workable";
import type { Criteria } from "@/lib/types";

const criteria: Criteria = {
  profile: { title: "Enfermera", relatedTitles: [], yearsExperience: 3, skills: [], languages: [], country: "MX" },
  modes: [], country: "MX", region: "", locale: "es", terms: ["enfermera"],
};
const signal = () => new AbortController().signal;

const answerFirst = (body: string) => {
  let calls = 0;
  const fetch = vi.fn(async (_url: string) => (calls++ === 0 ? new Response(body) : new Response("", { status: 404 })));
  vi.stubGlobal("fetch", fetch);
  return fetch;
};
const failAll = () => vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 429 })));

beforeEach(() => {
  clearCache();
  clearFeeds();
});
afterEach(() => vi.unstubAllGlobals());

describe("workable", () => {
  const job = {
    title: "Enfermera general", shortcode: "3B40", url: "https://apply.workable.com/j/3B40", telecommuting: false,
    published_on: "2026-08-25", country: "Mexico", city: "Monterrey", state: "Nuevo León",
    locations: [{ country: "Mexico", countryCode: "MX", city: "Monterrey", region: "Nuevo León", hidden: false }],
    description: "<p>3 years of experience</p>",
  };
  const answer = (...jobs: object[]) => answerFirst(JSON.stringify({ name: "Acme", jobs }));

  it("asks the public account endpoint and maps a listing", async () => {
    const fetch = answer(job);
    expect(await workable.search(criteria, signal())).toEqual([
      {
        id: "workable:3B40", source: "Workable", title: "Enfermera general", company: ats.workable[0].name,
        url: "https://apply.workable.com/j/3B40", location: "Monterrey, Nuevo León, Mexico", countries: ["MX"], mode: null,
        minYears: 3, publishedAt: "2026-08-25T00:00:00.000Z", description: "3 years of experience",
      },
    ]);
    expect(fetch.mock.calls[0][0]).toBe(`https://www.workable.com/api/accounts/${ats.workable[0].slug}?details=true`);
  });
  it("hides hidden cities, joins places and marks remote work", async () => {
    answer({
      ...job, telecommuting: true,
      locations: [
        { country: "Mexico", countryCode: "MX", city: "Monterrey", region: "Nuevo León", hidden: true },
        { country: "Colombia", countryCode: "CO", city: "Bogotá", region: "", hidden: false },
      ],
    });
    const [found] = await workable.search(criteria, signal());
    expect(found).toMatchObject({ location: "Mexico; Bogotá, Colombia", countries: ["MX", "CO"], mode: "remote" });
  });
  it("drops unsafe links and fails only when every company fails", async () => {
    answer({ ...job, url: "javascript:alert(1)" });
    expect(await workable.search(criteria, signal())).toEqual([]);
    clearCache();
    failAll();
    await expect(workable.search(criteria, signal())).rejects.toThrow();
  });
});

const place = (city: string, country: string, name = city) =>
  `<tt:location><tt:name>${name}</tt:name><tt:address/><tt:city>${city}</tt:city><tt:country>${country}</tt:country></tt:location>`;

const item = ({ status = "none", places = place("Heroica Matamoros", "Mexico"), link = "https://saluddigna.na.teamtailor.com/jobs/7-enfermera" } = {}) =>
  `<item><title>Enfermera &amp; apoyo</title>
  <description>&lt;p&gt;3 años de experiencia&lt;/p&gt;&lt;p&gt;Toma de muestras&amp;nbsp;diaria&lt;/p&gt;</description>
  <pubDate>Wed, 11 Nov 2026 10:22:47 -0600</pubDate><link>${link}</link><remoteStatus>${status}</remoteStatus>
  <guid>43d9</guid><tt:locations>${places}</tt:locations></item>`;

const rss = (...items: string[]) =>
  `<?xml version="1.0"?><rss xmlns:tt="https://teamtailor.com/locations"><channel><title>Board</title>${items.join("")}</channel></rss>`;

describe("teamtailor", () => {
  it("asks the documented RSS feed and maps a listing", async () => {
    const fetch = answerFirst(rss(item()));
    expect(await teamtailor.search(criteria, signal())).toEqual([
      {
        id: "teamtailor:43d9", source: "Teamtailor", title: "Enfermera & apoyo", company: ats.teamtailor[0].name,
        url: "https://saluddigna.na.teamtailor.com/jobs/7-enfermera", location: "Heroica Matamoros, Mexico", countries: ["MX"],
        mode: null, minYears: 3, publishedAt: "2026-11-11T16:22:47.000Z",
        description: "3 años de experiencia Toma de muestras diaria",
      },
    ]);
    expect(fetch.mock.calls[0][0]).toBe(`https://${ats.teamtailor[0].slug}.teamtailor.com/jobs.rss?per_page=800`);
  });
  it("reads work modes and several places", async () => {
    answerFirst(
      rss(
        item({ status: "hybrid", places: place("Tlalpan", "Mexico") + place("Tlalpan", "Mexico") + place("", "Guatemala", "Zona 10") }),
        item({ status: "fully", places: "" }),
        item({ status: "onsite", places: place("Narnia", "Nowhere") }),
      ),
    );
    const jobs = await teamtailor.search(criteria, signal());
    expect(jobs.map((job) => job.mode)).toEqual(["hybrid", "remote", "onsite"]);
    expect(jobs[0]).toMatchObject({ location: "Tlalpan, Mexico; Zona 10, Guatemala", countries: ["MX", "GT"] });
    expect(jobs[1]).toMatchObject({ location: "", countries: [] });
    expect(jobs[2].countries).toEqual([]);
  });
  it("drops unsafe links", async () => {
    answerFirst(rss(item({ link: "javascript:alert(1)" })));
    expect(await teamtailor.search(criteria, signal())).toEqual([]);
  });
  it("downloads each board once per hour and retries a failed one", async () => {
    const fetch = answerFirst(rss(item()));
    await teamtailor.search(criteria, signal());
    expect(await teamtailor.search(criteria, signal())).toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(ats.teamtailor.length * 2 - 1);
  });
  it("fails when no board answers with a feed", async () => {
    failAll();
    await expect(teamtailor.search(criteria, signal())).rejects.toThrow();
    clearFeeds();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html></html>")));
    await expect(teamtailor.search(criteria, signal())).rejects.toThrow();
  });
});

describe("configured sources", () => {
  it("searches Workable and Teamtailor", () => {
    expect(sources.map((source) => source.name)).toEqual(expect.arrayContaining(["Workable", "Teamtailor"]));
  });
  it("stays within Workable's request limit", () => {
    expect(ats.workable.length).toBeLessThanOrEqual(5);
  });
});
