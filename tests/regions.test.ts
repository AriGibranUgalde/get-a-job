import { afterEach, describe, expect, it, vi } from "vitest";
import { filterJobs } from "@/lib/jobs/match";
import { MEXICAN_STATES } from "@/lib/jobs/regions";
import { clearCache } from "@/lib/jobs/run";
import { himalayas } from "@/lib/sources/himalayas";
import type { Criteria, Job } from "@/lib/types";

const criteria: Criteria = {
  profile: { title: "Developer", relatedTitles: [], yearsExperience: 3, skills: [], languages: [], country: "MX" },
  modes: [], country: "MX", region: "", locale: "es", terms: ["developer"],
};
const job = (location: string, source = "s"): Job => ({
  id: location, source, title: "Developer", company: "Acme", url: "https://a.com", location, countries: [],
  mode: "onsite", minYears: null, publishedAt: null, description: "",
});
const kept = (region: string, locations: string[], country = "MX") =>
  filterJobs(locations.map((location) => job(location)), { ...criteria, region, country }).map((found) => found.id);

describe("region filter", () => {
  it("covers the 32 states", () => {
    expect(MEXICAN_STATES).toHaveLength(32);
  });
  it.each(["CDMX", "Ciudad de México", "Mexico City", "DF", "D.F.", "Distrito Federal"])("matches %s to its aliases", (region) => {
    const same = ["Mexico City, Mexico", "Ciudad de México", "CDMX", "México, D.F.", "Hybrid - Mexico City"];
    expect(kept(region, [...same, "Monterrey, Mexico", "Toluca, Estado de México"])).toEqual(same);
  });
  it("matches a state to its cities", () => {
    expect(kept("Jalisco", ["Guadalajara", "Zapopan, Mexico", "Monterrey"])).toEqual(["Guadalajara", "Zapopan, Mexico"]);
    expect(kept("N.L.", ["Monterrey", "San Pedro Garza García", "Apodaca, N. L.", "Guadalajara"])).toEqual([
      "Monterrey", "San Pedro Garza García", "Apodaca, N. L.",
    ]);
  });
  it("matches a city to its state but not to another city", () => {
    expect(kept("Guadalajara", ["Jalisco, Mexico", "Guadalajara", "Puerto Vallarta, Jalisco", "Monterrey"])).toEqual([
      "Jalisco, Mexico", "Guadalajara",
    ]);
  });
  it("matches any comma-separated part and ignores the country", () => {
    expect(kept("Polanco, CDMX", ["Mexico City", "Monterrey"])).toEqual(["Mexico City"]);
    expect(kept("Monterrey, Mexico", ["Monterrey", "Guadalajara, Mexico"])).toEqual(["Monterrey"]);
    expect(kept("México", ["Monterrey", "Guadalajara"])).toEqual(["Monterrey", "Guadalajara"]);
  });
  it("keeps the state of México apart from the country", () => {
    expect(kept("Estado de México", ["Naucalpan", "Toluca, Mexico", "Edomex", "Mexico City", "Monterrey, Mexico"])).toEqual([
      "Naucalpan", "Toluca, Mexico", "Edomex",
    ]);
  });
  it("keeps León apart from Nuevo León, and the two Californias apart", () => {
    expect(kept("León", ["León, Guanajuato", "Monterrey, Nuevo León", "Nuevo León"])).toEqual(["León, Guanajuato"]);
    expect(kept("Nuevo León", ["León, Guanajuato", "Monterrey"])).toEqual(["Monterrey"]);
    expect(kept("Baja California", ["Tijuana", "La Paz, Baja California Sur"])).toEqual(["Tijuana"]);
  });
  it("keeps broad locations", () => {
    const broad = ["LATAM", "Latin America", "Latinoamérica", "Mexico, LATAM", "Worldwide"];
    expect(kept("Jalisco", [...broad, "Monterrey"])).toEqual(broad);
  });
  it("never removes jobs from sources that searched by region", () => {
    const jobs = [job("Monterrey", "Adzuna"), job("Mérida", "Jooble"), job("Tijuana", "Lever")];
    expect(filterJobs(jobs, { ...criteria, region: "Jalisco" })).toEqual(jobs.slice(0, 2));
  });
  it("matches other regions literally", () => {
    expect(kept("Madrid", ["Madrid, Spain", "Barcelona"], "ES")).toEqual(["Madrid, Spain"]);
    expect(kept("León", ["León, Spain", "Guanajuato"], "ES")).toEqual(["León, Spain"]);
    expect(kept("Austin, TX", ["Austin", "Dallas, TX", "Boston"], "US")).toEqual(["Austin", "Dallas, TX"]);
    expect(kept("San Francisco, CA", ["Chicago", "Oakland, CA"], "US")).toEqual(["Oakland, CA"]);
  });
});

describe("himalayas countries", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("leaves countries unknown when a region is listed", async () => {
    clearCache();
    const listing = {
      guid: "1", title: "Developer", companyName: "Acme", applicationLink: "https://a.com",
      locationRestrictions: ["LATAM", "United States"], pubDate: null, expiryDate: null, description: null,
    };
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ jobs: [listing] })));
    const [found] = await himalayas.search(criteria, new AbortController().signal);
    expect(found).toMatchObject({ location: "LATAM, United States", countries: [] });
  });
});
