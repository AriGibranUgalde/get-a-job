import { afterEach, describe, expect, it, vi } from "vitest";

const BUNDLED = ["es", "en", "pt", "fr", "de", "it"];

async function load() {
  vi.resetModules();
  return import("@/lib/i18n");
}

function stubNames(names: Record<string, string>, own: string[] = []) {
  class DisplayNames {
    static supportedLocalesOf = (codes: string[]) => codes.filter((code) => own.includes(code));
    constructor(
      _locales: string[],
      private options: { fallback?: "code" | "none" },
    ) {}
    of(code: string) {
      return names[code] ?? (this.options.fallback === "none" ? undefined : code);
    }
  }
  vi.stubGlobal("Intl", { ...Intl, Collator: Intl.Collator, DisplayNames });
}

const base = { es: "español", en: "English", pt: "português", fr: "français", de: "Deutsch", it: "italiano" };

afterEach(() => vi.unstubAllGlobals());

describe("language list", () => {
  it("puts the bundled languages first and sorts the rest by name", async () => {
    const { languageOptions } = await load();
    const list = languageOptions("es");
    expect(list.slice(0, 6).map(({ code }) => code)).toEqual(BUNDLED);
    const rest = list.slice(6).map(({ name }) => name);
    expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b, "es")));
    expect(rest.length).toBeGreaterThan(50);
  });

  it("never shows a bare code or a repeated name", async () => {
    const { languageOptions } = await load();
    for (const locale of ["es", "en", "ja", "aa"]) {
      const list = languageOptions(locale);
      for (const { code, name } of list) expect(name.toLowerCase(), code).not.toBe(code);
      const names = list.map(({ name }) => name.toLocaleLowerCase(locale));
      expect(new Set(names).size, locale).toBe(names.length);
    }
  });

  it("drops languages without a display name everywhere", async () => {
    stubNames({ ...base, ak: "Akan", tw: "Akan", sw: "Kiswahili", ab: "ab" });
    const { languageOptions, isLanguage, pickLanguage } = await load();
    expect(languageOptions("es").map(({ code }) => code)).toEqual([...BUNDLED, "ak", "sw"]);
    for (const code of ["aa", "ab", "tw"]) expect(isLanguage(code), code).toBe(false);
    expect(pickLanguage(["aa-ET", "sw"])).toBe("sw");
    expect(pickLanguage(["aa"])).toBe("en");
  });

  it("keeps the chosen language when its name collides in the current locale", async () => {
    const { languageOptions: before } = await load();
    expect(before("es", "sw").some(({ code }) => code === "sw")).toBe(true);
    stubNames({ ...base, ak: "Akan", tw: "Twi" });
    const { languageOptions } = await load();
    stubNames({ ...base, ak: "Akan", tw: "Akan" });
    expect(languageOptions("es", "tw").map(({ code }) => code)).toEqual([...BUNDLED, "tw"]);
  });
});
