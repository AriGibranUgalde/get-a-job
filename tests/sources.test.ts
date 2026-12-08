import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache, runSources } from "@/lib/jobs/run";
import { getonbrd } from "@/lib/sources/getonbrd";
import { greenhouse } from "@/lib/sources/greenhouse";
import type { Criteria, Job, Source } from "@/lib/types";

const criteria: Criteria = {
  profile: { title: "Developer", relatedTitles: [], yearsExperience: 3, skills: [], languages: [], country: "MX" },
  modes: [], country: "MX", region: "", locale: "es", terms: ["developer"],
};
const signal = new AbortController().signal;
const json = (data: unknown) => new Response(JSON.stringify(data));

const board = (url: string) => ({
  data: [
    {
      id: "dev-1",
      attributes: {
        title: "Developer", description: "<p>3 years of experience</p>", functions: "<p>Build</p>", desirable: null,
        remote: false, remote_modality: "hybrid", countries: ["Chile"], published_at: 1796664137,
        company: { data: { attributes: { name: "Acme" } } },
      },
      links: { public_url: url },
    },
  ],
});

beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

describe("getonbrd", () => {
  it("maps a listing", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(board("https://www.getonbrd.com/jobs/dev-1"))));
    expect(await getonbrd.search(criteria, signal)).toEqual([
      {
        id: "getonbrd:dev-1", source: "Get on Board", title: "Developer", company: "Acme",
        url: "https://www.getonbrd.com/jobs/dev-1", location: "Chile", countries: ["CL"], mode: "hybrid",
        minYears: 3, publishedAt: "2026-12-07T17:22:17.000Z", description: "3 years of experience Build",
      },
    ]);
  });
  it("drops unsafe links", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(board("javascript:alert(1)"))));
    expect(await getonbrd.search(criteria, signal)).toEqual([]);
  });
});

describe("greenhouse", () => {
  const job = {
    id: 7, title: "Developer", company_name: "GitLab", absolute_url: "https://job-boards.greenhouse.io/gitlab/jobs/7",
    location: { name: "Remote, Canada; Remote, United States" }, first_published: "2026-10-23T18:47:07-04:00",
    content: "&lt;p&gt;Code&lt;/p&gt;",
  };
  it("maps a listing and survives a company that is gone", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", vi.fn(async () => (calls++ === 0 ? json({ jobs: [job] }) : new Response("", { status: 404 }))));
    expect(await greenhouse.search(criteria, signal)).toEqual([
      {
        id: "greenhouse:7", source: "Greenhouse", title: "Developer", company: "GitLab",
        url: "https://job-boards.greenhouse.io/gitlab/jobs/7", location: "Remote, Canada; Remote, United States",
        countries: ["CA", "US"], mode: "remote", minYears: null, publishedAt: "2026-10-23T22:47:07.000Z", description: "Code",
      },
    ]);
  });
  it("fails only when every company fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    await expect(greenhouse.search(criteria, signal)).rejects.toThrow();
  });
});

describe("runSources", () => {
  it("keeps the sources that answer and names the ones that do not", async () => {
    const sources: Source[] = [
      { name: "rota", search: async () => { throw new Error("x"); } },
      { name: "lenta", search: () => new Promise(() => {}) },
      { name: "sana", search: async () => [{ id: "a" } as Job] },
    ];
    expect(await runSources(sources, criteria, 20)).toEqual({ jobs: [{ id: "a" }], failed: ["rota", "lenta"], partial: [] });
  });
});
