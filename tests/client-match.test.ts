import { describe, expect, it } from "vitest";
import { highlight, matchedSkills, snippet, sortJobs } from "@/lib/client/match";
import type { RankedJob } from "@/lib/types";

const marked = (text: string, skills: string[]) => highlight(text, skills).filter((part) => part.hit).map((part) => part.text);

describe("highlight", () => {
  it("marks whole skills ignoring case and accents, and keeps the text intact", () => {
    const text = "Buscamos Nómina y EXCEL avanzado; no Excelencia.";
    expect(marked(text, ["excel", "nomina"])).toEqual(["Nómina", "EXCEL"]);
    expect(highlight(text, ["excel"]).map((part) => part.text).join("")).toBe(text);
  });

  it("handles symbols and very short names", () => {
    expect(marked("C++ y C#, además de C.", ["C++", "c#", "C"])).toEqual(["C++", "C#"]);
    expect(marked("Go developer ready to go", ["Go"])).toEqual(["Go"]);
  });

  it("returns the text alone without skills", () => {
    expect(highlight("Hola", [])).toEqual([{ text: "Hola", hit: false }]);
  });
});

describe("matchedSkills", () => {
  it("lists only the skills the job mentions", () => {
    expect(matchedSkills({ title: "Contador SAP", description: "Uso de Excel" } as RankedJob, ["Excel", "SAP", "Java"])).toEqual(["Excel", "SAP"]);
  });
});

describe("snippet", () => {
  it("starts at the requirements and is cut at a word", () => {
    const long = `${"Somos una gran empresa. ".repeat(20)}Requisitos: ${"Excel avanzado ".repeat(30)}`;
    const cut = snippet(long);
    expect(cut.startsWith("Requisitos:")).toBe(true);
    expect(cut.endsWith("…")).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(221);
    expect(snippet("Corto")).toBe("Corto");
  });
});

describe("sortJobs", () => {
  const job = (id: string, publishedAt: string | null) => ({ id, publishedAt }) as RankedJob;
  const jobs = [job("a", null), job("b", "2026-01-01"), job("c", "2026-03-01")];

  it("keeps the ranking or puts the newest first, undated last", () => {
    expect(sortJobs(jobs, "match").map(({ id }) => id)).toEqual(["a", "b", "c"]);
    expect(sortJobs(jobs, "date").map(({ id }) => id)).toEqual(["c", "b", "a"]);
    expect(jobs.map(({ id }) => id)).toEqual(["a", "b", "c"]);
  });
});
