import { afterEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "@/lib/jobs/run";
import { fromCompanies } from "@/lib/sources/companies";
import type { Job } from "@/lib/types";

const url = (slug: string) => `https://a.com/${slug}`;
const toJobs = (_data: unknown, company: string) => [{ company, url: "https://a.com/job", description: "" } as Job];
const names = (jobs: Job[]) => jobs.map((job) => job.company);

afterEach(() => {
  vi.unstubAllGlobals();
  clearCache();
});

describe("fromCompanies", () => {
  it("keeps the boards that answered and picks up a late one on the next search", async () => {
    let finishSlow!: () => void;
    const fetch = vi.fn((address: string) =>
      address.endsWith("slow")
        ? new Promise<Response>((resolve) => (finishSlow = () => resolve(new Response("{}"))))
        : Promise.resolve(new Response("{}")),
    );
    vi.stubGlobal("fetch", fetch);
    const companies = [{ slug: "fast", name: "Fast" }, { slug: "slow", name: "Slow" }];
    const search = () => fromCompanies(companies, url, toJobs, new AbortController().signal, 20);
    expect(names(await search())).toEqual(["Fast"]);
    finishSlow();
    expect(names(await search())).toEqual(["Fast", "Slow"]);
    expect(fetch).toHaveBeenCalledTimes(2);
  }, 1000);
});
