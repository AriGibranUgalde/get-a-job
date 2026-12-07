import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "@/lib/jobs/run";
import { adzuna } from "@/lib/sources/adzuna";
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
  vi.stubEnv("ADZUNA_APP_ID", "id");
  vi.stubEnv("ADZUNA_APP_KEY", "secret");
  vi.stubEnv("JOOBLE_KEYS", '{"MX":"mx-key"}');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("without keys or coverage", () => {
  it("returns nothing and calls nothing", async () => {
    const fetch = stub(() => json({}));
    expect(await adzuna.search({ ...criteria, country: "CO" }, signal)).toEqual([]);
    expect(await adzuna.search({ ...criteria, country: "" }, signal)).toEqual([]);
    expect(await jooble.search({ ...criteria, country: "US" }, signal)).toEqual([]);
    expect(await jooble.search({ ...criteria, country: "" }, signal)).toEqual([]);
    vi.stubEnv("ADZUNA_APP_KEY", "");
    vi.stubEnv("JOOBLE_KEYS", "");
    expect(await adzuna.search(criteria, signal)).toEqual([]);
    expect(await jooble.search(criteria, signal)).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("adzuna", () => {
  const listing = (redirect_url: string) => ({
    results: [
      {
        id: "99", title: "<strong>Abogado</strong> corporativo", description: "3 años de experiencia en contratos…",
        created: "2026-12-01T10:00:00Z", redirect_url,
        company: { display_name: "Despacho Ruiz" }, location: { display_name: "Guadalajara, Jalisco" },
      },
    ],
  });

  it("searches the country with the region and maps a listing", async () => {
    const fetch = stub(() => json(listing("https://www.adzuna.com.mx/land/ad/99")));
    expect(await adzuna.search(criteria, signal)).toEqual([
      {
        id: "adzuna:99", source: "Adzuna", title: "Abogado corporativo", company: "Despacho Ruiz",
        url: "https://www.adzuna.com.mx/land/ad/99", location: "Guadalajara, Jalisco", countries: ["MX"], mode: null,
        minYears: 3, publishedAt: "2026-12-01T10:00:00.000Z", description: "3 años de experiencia en contratos…",
      },
    ]);
    const url = new URL(fetch.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe("https://api.adzuna.com/v1/api/jobs/mx/search/1");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      app_id: "id", app_key: "secret", what: "abogado", where: "Jalisco", results_per_page: "50",
    });
  });
  it("omits an empty region", async () => {
    const fetch = stub(() => json({ results: [] }));
    await adzuna.search({ ...criteria, region: " " }, signal);
    expect(new URL(fetch.mock.calls[0][0]).searchParams.has("where")).toBe(false);
  });
  it("drops unsafe links", async () => {
    stub(() => json(listing("javascript:alert(1)")));
    expect(await adzuna.search(criteria, signal)).toEqual([]);
  });
  it("fails without leaking the key", async () => {
    stub(() => new Response("", { status: 401 }));
    await expect(adzuna.search(criteria, signal)).rejects.toThrow(/^401 api\.adzuna\.com$/);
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
    expect(url).toBe("https://jooble.org/api/mx-key");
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
    await expect(search()).rejects.toThrow(/^429 jooble\.org$/);
    await expect(search()).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
