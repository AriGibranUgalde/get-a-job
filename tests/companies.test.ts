import { afterEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "@/lib/jobs/run";
import { fromCompanies } from "@/lib/sources/companies";

afterEach(() => {
  vi.unstubAllGlobals();
  clearCache();
});

describe("fromCompanies", () => {
  it("keeps the boards that answered when one hangs", async () => {
    vi.stubGlobal("fetch", (url: string, init: RequestInit) =>
      url.endsWith("slow")
        ? new Promise((_, reject) => init.signal!.addEventListener("abort", () => reject(new Error("aborted"))))
        : Promise.resolve(new Response('{"jobs":[]}')),
    );
    const companies = [{ slug: "fast", name: "Fast" }, { slug: "slow", name: "Slow" }];
    const answered = await fromCompanies(companies, (slug) => `https://a.com/${slug}`, new AbortController().signal, 20);
    expect(answered.map((entry) => entry.company.slug)).toEqual(["fast"]);
  }, 1000);
});
