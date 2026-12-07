import { describe, expect, it } from "vitest";
import { catalogs, format, pickLocale } from "@/lib/i18n";

const variables = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe("messages", () => {
  it("keeps the same keys and variables in every catalog", () => {
    for (const catalog of Object.values(catalogs)) {
      expect(Object.keys(catalog).sort()).toEqual(Object.keys(catalogs.es).sort());
      for (const [key, text] of Object.entries(catalogs.es)) {
        const other = (catalog as Record<string, string>)[key];
        expect(other.trim(), key).not.toBe("");
        expect(variables(other), key).toEqual(variables(text));
      }
    }
  });

  it("has a message for every client error", () => {
    const cv = ["not_pdf", "too_big", "too_many_pages", "no_text", "unreadable", "invalid", "limit", "ai_unavailable", "failed"];
    for (const code of cv) expect(catalogs.es).toHaveProperty([`error.${code}`]);
    for (const code of ["invalid", "limit", "failed"]) expect(catalogs.es).toHaveProperty([`searchError.${code}`]);
  });

  it("replaces variables and leaves unknown ones", () => {
    expect(format({ a: "{n} de {m}" }, "a", { n: 0 })).toBe("0 de {m}");
    expect(format({}, "missing")).toBe("missing");
  });

  it("picks a catalog from the browser languages", () => {
    expect(pickLocale(["es-MX"])).toBe("es");
    expect(pickLocale(["ja", "en-GB"])).toBe("en");
    expect(pickLocale(["toString"])).toBe("en");
    expect(pickLocale([])).toBe("en");
  });
});
