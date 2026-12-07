import { describe, expect, it } from "vitest";
import { browserCountry } from "@/lib/client/profile";

describe("browserCountry", () => {
  it("takes the first language that names a country", () => {
    expect(browserCountry(["es", "es-AR", "en-US"])).toBe("AR");
    expect(browserCountry(["zh-Hant-TW"])).toBe("TW");
    expect(browserCountry(["en-gb"])).toBe("GB");
  });

  it("skips regions the country list does not offer", () => {
    expect(browserCountry(["es-419", "en-EU", "es-CO"])).toBe("CO");
  });

  it("skips malformed tags", () => {
    expect(browserCountry(["", "en_US@posix", "pt-BR"])).toBe("BR");
  });

  it("falls back to Mexico", () => {
    expect(browserCountry(["es", "en"])).toBe("MX");
    expect(browserCountry([])).toBe("MX");
  });
});
