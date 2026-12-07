import { describe, expect, it } from "vitest";
import { countryCode, extractMinYears, fold, isWebUrl, modeFromText, stripHtml } from "@/lib/jobs/normalize";

describe("normalize", () => {
  it("folds case and accents", () => {
    expect(fold("Querétaro")).toBe("queretaro");
  });
  it("strips escaped HTML", () => {
    expect(stripHtml("&lt;p&gt;Hola &amp;amp; adiós&lt;/p&gt;")).toBe("Hola & adiós");
  });
  it("reads required years only next to experience words", () => {
    expect(extractMinYears("3+ years of experience")).toBe(3);
    expect(extractMinYears("Experiencia de 2 a 4 años")).toBe(2);
    expect(extractMinYears("Mínimo 5 años de experiencia")).toBe(5);
    expect(extractMinYears("Founded 10 years ago")).toBeNull();
  });
  it("recognizes country names", () => {
    expect(countryCode("México")).toBe("MX");
    expect(countryCode("USA")).toBe("US");
    expect(countryCode("Myanmar (Burma)")).toBe("MM");
    expect(countryCode("European Union")).toBeNull();
    expect(countryCode("Georgia")).toBeNull();
  });
  it("detects the work mode", () => {
    expect(modeFromText("Remote - Canada")).toBe("remote");
    expect(modeFromText("Híbrido, CDMX")).toBe("hybrid");
    expect(modeFromText("Presencial")).toBe("onsite");
    expect(modeFromText("Atlanta, Georgia")).toBeNull();
  });
  it("accepts only web links", () => {
    expect(isWebUrl("https://a.com/x")).toBe(true);
    expect(isWebUrl("javascript:alert(1)")).toBe(false);
    expect(isWebUrl("")).toBe(false);
  });
});
