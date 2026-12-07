import { describe, expect, it } from "vitest";
import { placement } from "@/lib/jobs/places";

const at = (title: string, location: string, country = "MX") => placement({ title, location, countries: [] }, country);

describe("country named in the title", () => {
  it("excludes a remote listing tagged for another country", () => {
    expect(at("Junior Tax Accountant (US)", "Remote")).toBe("out");
    expect(at("Desarrollador Full-Stack (USA)", "Remote")).toBe("out");
    expect(at("Analista (Brazil)", "")).toBe("out");
    expect(at("Desarrollador Full-Stack (USA)", "Remote", "US")).toBe("in");
  });
  it("keeps titles that only mention a standard or Mexico", () => {
    expect(at("Contador (US GAAP)", "Remote")).toBe("unknown");
    expect(at("Software Engineer (Mexico)", "Remote")).toBe("in");
    expect(at("Contador (USA)", "Guadalajara, Jalisco")).toBe("in");
  });
  it("knows more Brazilian cities", () => {
    expect(at("Developer", "Campinas")).toBe("out");
  });
});
