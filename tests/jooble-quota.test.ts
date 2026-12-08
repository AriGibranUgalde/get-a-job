import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "@/lib/jobs/run";
import { allowAi, allowJooble, createStore } from "@/lib/limits";
import { jooble } from "@/lib/sources/jooble";
import type { Criteria } from "@/lib/types";

const criteria: Criteria = {
  profile: { title: "Contador", relatedTitles: [], yearsExperience: 1, skills: [], languages: [], country: "MX" },
  modes: [], country: "MX", region: "", locale: "es", terms: ["Contador"],
};
const search = (term: string, country = "MX") =>
  jooble.search({ ...criteria, country, terms: [term] }, new AbortController().signal);
const spend = async (country: string, times: number) => {
  for (let i = 0; i < times; i++) await allowJooble(country);
};
const fetch = vi.fn(async () => new Response('{"jobs":[]}'));

beforeEach(() => {
  clearCache();
  fetch.mockClear();
  vi.stubGlobal("fetch", fetch);
  vi.stubEnv("JOOBLE_KEYS", '{"MX":"k-mx","CO":"k-co","PE":"k-pe"}');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("jooble daily cap", () => {
  it("allows 90 per country and day, apart from the AI budget", async () => {
    vi.useFakeTimers({ now: new Date("2026-03-01T10:00:00Z") });
    const store = createStore();
    for (let i = 0; i < 90; i++) expect(await allowJooble("MX", store)).toBe(true);
    expect(await allowJooble("MX", store)).toBe(false);
    expect(await allowJooble("CO", store)).toBe(true);
    expect(await allowAi("busqueda", store)).toBe(true);
    vi.setSystemTime(new Date("2026-03-02T10:00:00Z"));
    expect(await allowJooble("MX", store)).toBe(true);
  });
  it("denies when the store fails", async () => {
    const fail = () => Promise.reject(new Error("disk"));
    expect(await allowJooble("MX", { incr: fail, get: fail, set: fail })).toBe(false);
  });
  it("makes no request once spent, but still serves cached answers", async () => {
    await spend("CO", 89);
    await search("chofer", "CO");
    await expect(search("soldador", "CO")).rejects.toThrow("daily");
    expect(await search("chofer", "CO")).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("spends one for requests shared or cached", async () => {
    await spend("PE", 88);
    await Promise.all([search("cajero", "PE"), search("cajero", "PE")]);
    await search("cajero", "PE");
    await search("mesero", "PE");
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
