import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "@/lib/jobs/run";
import { greenhouse } from "@/lib/sources/greenhouse";
import type { Criteria } from "@/lib/types";

async function map(fields: Record<string, unknown>) {
  const listing = { id: 1, title: "Developer", absolute_url: "https://example.com/1", location: { name: "Mexico City" }, ...fields };
  clearCache();
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ jobs: [listing] }))));
  const [job] = await greenhouse.search({} as Criteria, new AbortController().signal);
  return job;
}

const at = (name: string) => ({ location: { name } });
const field = (name: string, value: unknown) => ({ metadata: [{ name, value }] });
const says = (text: string) => ({ content: `&lt;p&gt;${text}&lt;/p&gt;` });

beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

describe("greenhouse location", () => {
  it("takes the place from the posting location field when the location is only a work mode", async () => {
    const job = await map({ ...at("Hybrid"), ...field("Job Posting Location", ["Mexico City, Mexico", "Austin, US"]) });
    expect(job).toMatchObject({ location: "Mexico City, Mexico; Austin, US", mode: "hybrid", countries: [] });
  });

  it.each([
    ["Distributed", "remote"],
    ["In-Office", "onsite"],
    ["Hybrid; In-Office", null],
    ["Distributed; Hybrid", null],
  ])("reads %s", async (name, mode) => {
    expect(await map(at(name))).toMatchObject({ location: name, mode });
  });

  it.each([
    ["Remote - UK, Spain, Ireland", []],
    ["Paris, France / London, UK", ["FR", "GB"]],
    ["Montréal, Canada / Toronto, Canada", ["CA"]],
    ["Singapore, Singapore", ["SG"]],
  ])("does not drop countries from %s", async (name, countries) => {
    expect((await map(at(name))).countries).toEqual(countries);
  });

  it("collapses stray spaces", async () => {
    expect(await map({ title: " Sales  Engineer ", ...at("Mexico ") })).toMatchObject({ title: "Sales Engineer", location: "Mexico" });
  });
});

describe("greenhouse work mode", () => {
  it.each([
    ["Workplace Type", "Onsite", "onsite"],
    ["Workplace Type", "Remote", "remote"],
    ["Working Model Eligibility", ["2-Flexible"], "hybrid"],
    ["Working Model Eligibility", ["1-In Office"], "onsite"],
    ["Working Model Eligibility", ["3-Fully Remote", "3CF-Customer Facing Remote"], "remote"],
    ["Working Model Eligibility", ["2-Flexible", "3-Fully Remote"], null],
    ["Working Model Eligibility", null, null],
  ])("reads the %s field %j", async (name, value, mode) => {
    expect((await map(field(name, value))).mode).toBe(mode);
  });

  it.each([
    [says("Apply now. #LI-Hybrid"), "hybrid"],
    [says("Apply now. #LI-remote"), "remote"],
    [says("Work Mode: Remote. We are hiring"), "remote"],
    [says("Mode: Hybrid – 2 days on-site"), "hybrid"],
    [{ title: "Developer (Hybrid)" }, "hybrid"],
    [says("#LI-Hybrid #LI-Remote"), null],
    [says("Mode: Remote or Hybrid"), null],
    [says("Experience with hybrid cloud and remote teams"), null],
    [{ title: "Hybrid Cloud Engineer" }, null],
    [{ ...at("Office Based - Taipei, Taiwan"), ...says("#LI-remote") }, null],
    [at("Home based - EMEA; Home Based - Americas"), "remote"],
    [at("Home based - EMEA; Office Based - London, UK"), null],
  ])("reads %j", async (fields, mode) => {
    expect((await map(fields)).mode).toBe(mode);
  });

  it("finds a tag past the stored description limit", async () => {
    expect((await map(says(`${"a ".repeat(5000)}#LI-Hybrid`))).mode).toBe("hybrid");
  });
});
