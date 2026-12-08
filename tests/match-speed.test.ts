import { afterEach, describe, expect, it, vi } from "vitest";
import { rankLocally } from "@/lib/jobs/match";
import type { Criteria, Job } from "@/lib/types";

const job = (id: string, title: string, description: string, over: Partial<Job> = {}): Job => ({
  id, source: "s", title, company: "Acme", url: "https://a.com", location: "", countries: ["MX"],
  mode: null, minYears: null, publishedAt: null, description, ...over,
});

const board = () => [
  job("nurse", "Enfermera", "Atención en hospital"),
  job("react-old", "Desarrolladora React", "TypeScript y Node.js", { publishedAt: "2026-01-01" }),
  job("react-new", "React Developers", "TypeScript, Node.js.", { publishedAt: "2026-06-01" }),
  job("senior", "Frontend Developer", "TypeScript", { minYears: 8 }),
  job("abroad", "Frontend Developer", "TypeScript", { countries: [], location: "Remote" }),
  job("skills", "Programmer", "C++, Go and machine learning models"),
  job("lowercase-go", "Programmer", "ready to go"),
  job("title-skill", "Go Engineer", "Servicios"),
  job("split", "Analista", "machine\n\nlearnings"),
];

const criteria = (title: string, skills: string[]): Criteria => ({
  profile: { title, relatedTitles: ["Frontend Developer"], yearsExperience: 3, skills, languages: [], country: "MX" },
  modes: [], country: "MX", region: "", locale: "es", terms: [title],
});
const web = criteria("Desarrollador React", ["TypeScript", "Node.js", "C++"]);
const data = criteria("Data Scientist", ["Go", "Machine Learning"]);
const ids = (jobs: Job[], wanted: Criteria) => rankLocally(jobs, wanted).map((item) => item.id);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ranking prepared jobs", () => {
  it("keeps the order across repeated searches with different profiles", () => {
    const jobs = board();
    const webOrder = ["react-new", "react-old", "abroad", "senior", "skills"];
    const dataOrder = ["abroad", "react-new", "senior", "skills", "title-skill", "split"];
    expect(ids(jobs, web)).toEqual(webOrder);
    expect(ids(jobs, data)).toEqual(dataOrder);
    expect(ids(jobs, web)).toEqual(webOrder);
    expect(ids(board(), data)).toEqual(dataOrder);
  });
  it("folds each job once", () => {
    const jobs = board().map((item) => ({ ...item, description: `${item.description} ${"relleno ".repeat(200)}` }));
    const normalize = vi.spyOn(String.prototype, "normalize");
    const longFolds = () => normalize.mock.contexts.filter((text) => String(text).length > 1000).length;
    rankLocally(jobs, web);
    expect(longFolds()).toBe(jobs.length);
    rankLocally(jobs, data);
    expect(longFolds()).toBe(jobs.length);
  });
});
