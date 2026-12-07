import { describe, expect, it } from "vitest";
import { validateCvFile, prepareCvText } from "@/lib/cv/pdf";
import { redactContacts } from "@/lib/cv/redact";

describe("redactContacts", () => {
  it("removes emails and phones", () => {
    expect(redactContacts("ana@correo.com +52 55 1234 5678")).not.toMatch(/correo|1234/);
    expect(redactContacts("Tel (555) 123-4567 y 5512345678")).not.toMatch(/4567|5512345678/);
  });
  it("removes personal links", () => {
    expect(redactContacts("linkedin.com/in/ana https://ana.dev www.ana.mx")).not.toMatch(/linkedin|ana\.dev|ana\.mx/);
  });
  it("keeps year and month ranges", () => {
    const text = "Backend 2018 - 2022, 01/2019 – 03/2021, 2015-2018 2019-2020";
    expect(redactContacts(text)).toBe(text);
  });
  it("keeps employment dates in other formats", () => {
    for (const text of ["Analista (2019 - 2021)", "(2015-2019)", "03.2019 - 05.2021", "2019-01 - 2021-05", "(01/2019 - 12/2020)"]) {
      expect(redactContacts(text)).toBe(text);
    }
  });
  it("removes phones written with other separators and social links", () => {
    const text = redactContacts("55\u20131234\u20135678 044/55/1234/5678 55\u00a01234\u00a05678 instagram.com/ana (55) 1234-5678");
    expect(text).not.toMatch(/1234|5678|instagram/);
  });
  it("keeps technology names with dots", () => {
    expect(redactContacts("Node.js y ASP.NET")).toBe("Node.js y ASP.NET");
  });
});

describe("cv file", () => {
  it("rejects files that are not PDF or are too big", () => {
    expect(validateCvFile({ type: "image/png", size: 10 })).toBe("not_pdf");
    expect(validateCvFile({ type: "application/pdf", size: 6 * 1024 * 1024 })).toBe("too_big");
    expect(validateCvFile({ type: "application/pdf", size: 1000 })).toBeNull();
  });
  it("reports a scanned CV as having no text", () => {
    expect(prepareCvText("  ")).toEqual({ error: "no_text" });
  });
  it("redacts and trims long text", () => {
    const result = prepareCvText("ana@correo.com " + "a ".repeat(20000)) as { text: string };
    expect(result.text.length).toBeLessThanOrEqual(8000);
    expect(result.text).not.toContain("correo");
  });
});
