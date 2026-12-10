import { readFileSync } from "node:fs";
import { it } from "vitest";
import { readProfile } from "@/lib/ai/profile";
import { scoreJobs } from "@/lib/ai/score";
import { searchTerms } from "@/lib/ai/terms";
import { redactContacts } from "@/lib/cv/redact";
import { byScoreThenDirect, dedupe, filterJobs, rankLocally } from "@/lib/jobs/match";
import { runSources } from "@/lib/jobs/run";
import { sources } from "@/lib/sources";

process.loadEnvFile(".env.local");
delete process.env.DATA_DIR;

const PAUSE_MS = 62_000;
const REGIONS: Record<string, string> = { tecnologia: "", contabilidad: "Nuevo León", diseno: "Ciudad de México" };
const tokens: number[] = [];
const groq = globalThis.fetch;

globalThis.fetch = async (url, init) => {
  const response = await groq(url, init);
  if (String(url).includes("api.groq.com")) {
    const body = await response.clone().json().catch(() => null);
    tokens.push(body?.usage?.total_tokens ?? 0);
  }
  return response;
};

for (const name of Object.keys(REGIONS)) {
  it(name, async () => {
    tokens.length = 0;
    const profile = await readProfile(redactContacts(readFileSync(`tests/fixtures/cv/${name}.txt`, "utf8")));
    const terms = await searchTerms(profile.title, "MX");
    const criteria = { profile, modes: [], country: "MX", region: REGIONS[name], locale: "es", terms };
    const { jobs } = await runSources(sources, criteria, 30_000);
    const ranked = rankLocally(dedupe(filterJobs(jobs, criteria)), criteria);
    const setup = tokens.reduce((sum, count) => sum + count, 0);
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    tokens.length = 0;
    const scores = new Map((await scoreJobs(profile, ranked, "es")).map((entry) => [entry.id, entry]));
    const top = ranked.map((job) => ({ ...job, ...scores.get(job.id) })).sort(byScoreThenDirect).slice(0, 10);
    console.log(`\n${name}: ${jobs.length} listings, ${ranked.length} related, tokens profile+terms ${setup}, scoring ${tokens[0]}`);
    console.log(top.map((job, index) => `${index + 1}. [${job.score}] ${job.title} | ${job.company}`).join("\n"));
  });
}
