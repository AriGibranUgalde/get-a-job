import { describe, expect, it } from "vitest";
import { regionOptions, suggest } from "@/lib/client/places";
import { mexicanPlaces } from "@/lib/jobs/regions";

const first = (query: string) => suggest(regionOptions("MX"), query)[0]?.value;
const values = (query: string) => suggest(regionOptions("MX"), query).map((option) => option.value);

describe("region suggestions", () => {
  it("ignores accents, case and dots", () => {
    expect(first("queretaro")).toBe("Querétaro");
    expect(first("QUERÉT")).toBe("Querétaro");
    expect(first("cdmx")).toBe("Ciudad de México");
    expect(first("d.f.")).toBe("Ciudad de México");
    expect(first("merida")).toBe("Mérida");
  });

  it("puts names that start with the query first and finds nothing for nonsense", () => {
    expect(values("leon").slice(0, 2)).toEqual(["León", "Nuevo León"]);
    expect(values("zzz")).toEqual([]);
  });

  it("has data only for Mexico", () => {
    expect(regionOptions("MX").length).toBeGreaterThan(100);
    expect(regionOptions("ES")).toEqual([]);
    expect(regionOptions("")).toEqual([]);
  });

  it("offers only values the region filter understands, within 80 characters", () => {
    const all = regionOptions("MX").map((option) => option.value);
    expect(new Set(all).size).toBe(all.length);
    for (const value of all) {
      expect(value.length).toBeLessThanOrEqual(80);
      expect(mexicanPlaces(value), value).not.toEqual([]);
    }
  });
});
