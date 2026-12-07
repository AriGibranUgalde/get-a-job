import { describe, expect, it } from "vitest";
import { filterJobs, rankLocally } from "@/lib/jobs/match";
import type { Criteria, Job } from "@/lib/types";

const criteria: Criteria = {
  profile: { title: "Developer", relatedTitles: [], yearsExperience: 3, skills: [], languages: [], country: "MX" },
  modes: [], country: "MX", region: "", locale: "es", terms: ["developer"],
};
const job = (location: string, countries: string[] = []): Job => ({
  id: location, source: "s", title: "Developer", company: "Acme", url: "https://a.com", location, countries,
  mode: "remote", minYears: null, publishedAt: null, description: "",
});
const kept = (country: string, locations: string[]) =>
  filterJobs(locations.map((location) => job(location)), { ...criteria, country }).map((found) => found.id);

const FOREIGN = [
  "Pittsburgh, PA", "Toronto", "US-Remote", "Remote, USA", "New York City", "Austin; New York City; Palo Alto",
  "Remote - Canada: Select locations", "Remote - US: Select locations", "Germany; Bosnia; Romania; Norway; E...",
  "San Francisco, CA", "Anywhere in the US", "Vancouver, BC", "Toronto, ON", "Austin, TX 78701", "U.S. Remote", "Albuquerque, New Mexico",
  "Bengaluru", "Guadalajara, Spain", "León, Nicaragua", "Mérida, Venezuela", "Córdoba, Argentina", "Santiago, Chile",
  "San José, Costa Rica", "Durango, Colorado", "London", "Remote - EMEA", "APAC", "Europe", "Hybrid - Berlin",
];

const MEXICAN = [
  "Mexico", "Remote - México", "Guadalajara", "León", "Mérida", "León, Guanajuato", "Mérida, Yucatán", "Mexico City",
  "CDMX", "Monterrey, N.L.", "San Pedro, NL", "Tijuana, BC", "Tijuana, B.C.", "La Paz, Baja California Sur",
  "Saltillo, CO", "Hybrid - Polanco", "New York City; Mexico City", "US or Mexico",
];

const OPEN = [
  "Home Based - Americas; Home based - EMEA", "LATAM", "Latin America", "Remote - North America", "Worldwide",
  "Global", "Anywhere", "Canada, LATAM",
  "Canada, Worldwide", "Global (US preferred)",
];

const UNKNOWN = ["", "Remote", "Santiago", "San José", "Córdoba", "Narnia", "Austin; Narnia", "Join us", "Hybrid"];

describe("country inferred from location", () => {
  it.each(FOREIGN)("drops %s for MX", (location) => {
    expect(kept("MX", [location])).toEqual([]);
  });
  it.each([...MEXICAN, ...OPEN, ...UNKNOWN])("keeps %s for MX", (location) => {
    expect(kept("MX", [location])).toEqual([location]);
  });
  it("works for other countries", () => {
    expect(kept("US", ["Pittsburgh, PA", "Remote, USA", "San Francisco, CA", "Toronto", "Mexico City", "LATAM"])).toEqual([
      "Pittsburgh, PA", "Remote, USA", "San Francisco, CA",
    ]);
    expect(kept("CA", ["Toronto", "Vancouver, BC", "Remote, CA", "US-Remote", "North America"])).toEqual([
      "Toronto", "Vancouver, BC", "Remote, CA", "North America",
    ]);
    expect(kept("DE", ["Germany; Bosnia", "Berlin, DE", "EMEA", "Europe", "LATAM", "Toronto"])).toEqual([
      "Germany; Bosnia", "Berlin, DE", "EMEA", "Europe",
    ]);
    expect(kept("ES", ["Guadalajara", "León", "Mérida", "Monterrey", "Americas"])).toEqual(["Guadalajara", "León", "Mérida"]);
    expect(kept("IN", ["Bengaluru", "APAC", "EMEA"])).toEqual(["Bengaluru", "APAC"]);
  });
  it("trusts countries given by the source over the text", () => {
    expect(filterJobs([job("Toronto", ["MX"])], criteria)).toHaveLength(1);
    expect(filterJobs([job("Mexico", ["CA"])], criteria)).toHaveLength(0);
  });
  it("ranks only unknown countries lower", () => {
    const ranked = rankLocally([job("Remote"), job("LATAM"), job("Mexico City")], criteria);
    expect(ranked.map((found) => found.id)).toEqual(["LATAM", "Mexico City", "Remote"]);
  });
});
