import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache, gather, runSources } from "@/lib/jobs/run";
import { getonbrd } from "@/lib/sources/getonbrd";
import { himalayas } from "@/lib/sources/himalayas";
import { jobicy } from "@/lib/sources/jobicy";
import { jooble } from "@/lib/sources/jooble";
import type { Criteria, Source } from "@/lib/types";

const criteria: Criteria = {
  profile: { title: "Developer", relatedTitles: [], yearsExperience: 3, skills: [], languages: [], country: "MX" },
  modes: [], country: "MX", region: "", locale: "es", terms: ["broken", "developer"],
};
const signal = () => new AbortController().signal;
const url = "https://a.com/1";
const cases: [Source, unknown][] = [
  [jooble, { jobs: [{ id: 1, title: "Developer", link: url }] }],
  [getonbrd, { data: [{ id: "1", attributes: { title: "Developer" }, links: { public_url: url } }] }],
  [himalayas, { jobs: [{ guid: "1", title: "Developer", companyName: "Acme", applicationLink: url }] }],
  [jobicy, { jobs: [{ id: 1, jobTitle: "Developer", companyName: "Acme", url }] }],
];

beforeEach(() => {
  clearCache();
  vi.stubEnv("JOOBLE_KEYS", '{"MX":"partial-key"}');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe.each(cases)("$name with several terms", (source, body) => {
  it("keeps the terms that answered", async () => {
    vi.stubGlobal("fetch", async (address: string, init?: RequestInit) =>
      `${address}${init?.body ?? ""}`.includes("broken") ? new Response("", { status: 500 }) : new Response(JSON.stringify(body)),
    );
    expect(await source.search(criteria, signal())).toHaveLength(1);
  });
  it("fails when every term fails", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));
    await expect(source.search(criteria, signal())).rejects.toThrow("500");
  });
});

describe("gather", () => {
  it("stops waiting for one that hangs and keeps the rest", async () => {
    const one = (item: number, bounded: AbortSignal) =>
      item ? Promise.resolve(item) : new Promise<number>((_, reject) => bounded.addEventListener("abort", () => reject(bounded.reason)));
    expect(await gather([0, 1], signal(), one, 20)).toEqual([1]);
  }, 1000);
  const answering = (name: string, error?: string): Source => ({
    name,
    search: async (_criteria, bounded) => {
      await gather(["ok", "other"], bounded, async (item) => {
        if (item === "other" && error) throw new Error(error);
        return item;
      });
      return [];
    },
  });
  it("names the sources that answered only in part, not the ones with a board that is gone", async () => {
    const sources = [answering("whole"), answering("slow", "timeout"), answering("gone", "404 a.com")];
    expect(await runSources(sources, criteria)).toEqual({ jobs: [], failed: [], partial: ["slow"] });
  });
});
