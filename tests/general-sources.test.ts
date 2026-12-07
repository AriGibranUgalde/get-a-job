import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "@/lib/jobs/run";
import { jooble } from "@/lib/sources/jooble";
import type { Criteria } from "@/lib/types";

const criteria: Criteria = {
  profile: { title: "Abogado", relatedTitles: [], yearsExperience: 3, skills: [], languages: [], country: "MX" },
  modes: [], country: "MX", region: "Jalisco", locale: "es", terms: ["abogado"],
};
const signal = new AbortController().signal;
const json = (data: unknown) => new Response(JSON.stringify(data));
const stub = (reply: () => Response) => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => reply());
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

beforeEach(() => {
  clearCache();
  vi.stubEnv("JOOBLE_KEYS", '{"MX":"mx-key"}');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("without keys or coverage", () => {
  it("returns nothing and calls nothing", async () => {
    const fetch = stub(() => json({}));
    expect(await jooble.search({ ...criteria, country: "US" }, signal)).toEqual([]);
    expect(await jooble.search({ ...criteria, country: "" }, signal)).toEqual([]);
    vi.stubEnv("JOOBLE_KEYS", "");
    expect(await jooble.search(criteria, signal)).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("jooble", () => {
  const listing = (link: string) => ({
    totalCount: 1,
    jobs: [
      {
        id: 123, title: "Enfermera", location: "Guadalajara", company: "Hospital Sur",
        snippet: "&nbsp;...<b>Enfermera</b> presencial...", link, updated: "2026-12-02T08:30:00.0000000Z",
      },
    ],
  });

  it("posts the term and region and maps a listing", async () => {
    const fetch = stub(() => json(listing("https://mx.jooble.org/desc/123")));
    expect(await jooble.search({ ...criteria, terms: ["enfermera"] }, signal)).toEqual([
      {
        id: "jooble:123", source: "Jooble", title: "Enfermera", company: "Hospital Sur",
        url: "https://mx.jooble.org/desc/123", location: "Guadalajara", countries: ["MX"], mode: null,
        minYears: null, publishedAt: "2026-12-02T08:30:00.000Z", description: "... Enfermera presencial...",
      },
    ]);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://mx.jooble.org/api/mx-key");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(init?.body as string)).toEqual({ keywords: "enfermera", location: "Jalisco" });
  });
  it("reuses a response to protect the daily quota", async () => {
    const fetch = stub(() => json(listing("https://mx.jooble.org/desc/123")));
    await jooble.search({ ...criteria, terms: ["chofer"] }, signal);
    await jooble.search({ ...criteria, terms: ["chofer"] }, signal);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("drops unsafe links", async () => {
    stub(() => json(listing("javascript:alert(1)")));
    expect(await jooble.search({ ...criteria, terms: ["soldador"] }, signal)).toEqual([]);
  });
  it("fails without leaking the key and does not cache the failure", async () => {
    const fetch = stub(() => new Response("", { status: 429 }));
    const search = () => jooble.search({ ...criteria, terms: ["contador"] }, signal);
    await expect(search()).rejects.toThrow(/^429 mx\.jooble\.org$/);
    await expect(search()).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
