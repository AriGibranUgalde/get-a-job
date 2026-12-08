import { describe, expect, it } from "vitest";
import { resetTime } from "@/lib/client/reset";
import { catalogs, format } from "@/lib/i18n";

const at = (iso: string, locale = "es") => resetTime(locale, new Date(iso), "America/Mexico_City");

describe("daily reset time", () => {
  it("is the next midnight UTC in the visitor's own clock", () => {
    expect(at("2026-12-08T09:10:00Z")).toBe("18:00");
    expect(at("2026-12-08T23:59:59Z")).toBe("18:00");
    expect(at("2026-12-09T00:00:00Z")).toBe("18:00");
    expect(resetTime("es-ES", new Date("2026-12-08T09:10:00Z"), "Europe/Madrid")).toBe("1:00");
  });

  it("is named by every limit message in every language", () => {
    for (const catalog of Object.values(catalogs)) {
      for (const key of ["error.limit", "error.site_limit", "searchError.limit"] as const) {
        expect(format(catalog, key, { time: "18:00" })).toContain("18:00");
      }
    }
  });
});
