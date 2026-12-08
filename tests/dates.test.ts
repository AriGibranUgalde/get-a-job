import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "@/lib/jobs/run";
import { ashby } from "@/lib/sources/ashby";
import { getonbrd } from "@/lib/sources/getonbrd";
import { greenhouse } from "@/lib/sources/greenhouse";
import { himalayas } from "@/lib/sources/himalayas";
import { jobicy } from "@/lib/sources/jobicy";
import { lever } from "@/lib/sources/lever";
import { teamtailor } from "@/lib/sources/teamtailor";
import { workable } from "@/lib/sources/workable";
import type { Criteria, Source } from "@/lib/types";

const criteria: Criteria = {
  profile: { title: "Developer", relatedTitles: [], yearsExperience: 3, skills: [], languages: [], country: "MX" },
  modes: [], country: "MX", region: "", locale: "es", terms: ["developer"],
};
const url = "https://a.com/1";
const bad = "not a date";
const cases: [Source, unknown][] = [
  [ashby, { jobs: [{ id: "1", title: "Developer", jobUrl: url, publishedAt: bad }] }],
  [getonbrd, { data: [{ id: "1", attributes: { title: "Developer", published_at: bad }, links: { public_url: url } }] }],
  [greenhouse, { jobs: [{ id: 1, title: "Developer", absolute_url: url, first_published: bad }] }],
  [himalayas, { jobs: [{ guid: "1", title: "Developer", applicationLink: url, pubDate: bad }] }],
  [jobicy, { jobs: [{ id: 1, jobTitle: "Developer", companyName: "Acme", url, pubDate: bad }] }],
  [lever, [{ id: "1", text: "Developer", hostedUrl: url, createdAt: bad }]],
  [teamtailor, `<rss><item><title>Developer</title><link>${url}</link><pubDate>${bad}</pubDate></item></rss>`],
  [workable, { jobs: [{ shortcode: "1", title: "Developer", url, published_on: bad }] }],
];

beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

describe.each(cases)("$name", (source, body) => {
  it("keeps a listing with an unreadable date", async () => {
    vi.stubGlobal("fetch", async () => new Response(typeof body === "string" ? body : JSON.stringify(body)));
    const [found] = await source.search(criteria, new AbortController().signal);
    expect(found).toMatchObject({ title: "Developer", publishedAt: null });
  });
});
