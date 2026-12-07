import companies from "@/config/ats-extra.json";
import { countryCode, extractMinYears, isWebUrl, stripHtml } from "@/lib/jobs/normalize";
import type { Company } from "@/lib/sources/companies";
import type { Job, Source, WorkMode } from "@/lib/types";

const MAX_JOBS = 800;
const MAX_DESCRIPTION = 8000;
const TTL_MS = 3_600_000;
const FETCH_MS = 30_000;
const WAIT_MS = 6000;

const MODES: Record<string, WorkMode> = { onsite: "onsite", hybrid: "hybrid", fully: "remote", temporary: "remote" };

const feeds = new Map<string, { expires: number; jobs: Promise<Job[]> }>();

export const clearFeeds = () => feeds.clear();

const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? "";

function toJob(item: string, company: string): Job {
  const places = [...item.matchAll(/<tt:location>([\s\S]*?)<\/tt:location>/g)].map(([, place]) => ({
    city: stripHtml(tag(place, "tt:city") || tag(place, "tt:name")),
    country: stripHtml(tag(place, "tt:country")),
  }));
  const location = [...new Set(places.map(({ city, country }) => [city, country].filter(Boolean).join(", ")))].join("; ");
  const codes = places.map((place) => countryCode(place.country));
  const description = stripHtml(tag(item, "description"));
  const published = tag(item, "pubDate");
  return {
    id: `teamtailor:${tag(item, "guid")}`,
    source: "Teamtailor",
    title: stripHtml(tag(item, "title")),
    company,
    url: stripHtml(tag(item, "link")),
    location,
    countries: codes.every((code) => code !== null) ? [...new Set(codes)] : [],
    mode: MODES[tag(item, "remoteStatus")] ?? null,
    minYears: extractMinYears(description),
    publishedAt: published ? new Date(published).toISOString() : null,
    description: description.slice(0, MAX_DESCRIPTION),
  };
}

async function download(url: string, company: string): Promise<Job[]> {
  const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_MS), cache: "no-store" });
  const xml = response.ok ? await response.text() : "";
  if (!xml.includes("<rss")) throw new Error(`${response.status} ${new URL(url).host}`);
  const jobs = xml
    .split("<item>")
    .slice(1, MAX_JOBS + 1)
    .map((item) => toJob(item, company))
    .filter((job) => isWebUrl(job.url));
  return JSON.parse(JSON.stringify(jobs));
}

function board({ slug, name }: Company): Promise<Job[]> {
  const url = `https://${slug}.teamtailor.com/jobs.rss?per_page=${MAX_JOBS}`;
  const hit = feeds.get(url);
  if (hit && hit.expires > Date.now()) return hit.jobs;
  const jobs = download(url, name);
  feeds.set(url, { expires: Date.now() + TTL_MS, jobs });
  jobs.catch(() => feeds.delete(url));
  return jobs;
}

export const teamtailor: Source = {
  name: "Teamtailor",
  async search(_criteria, signal) {
    const bounded = AbortSignal.any([signal, AbortSignal.timeout(WAIT_MS)]);
    const expired = new Promise<never>((_, reject) => bounded.addEventListener("abort", () => reject(bounded.reason), { once: true }));
    expired.catch(() => {});
    const results = await Promise.allSettled(companies.teamtailor.map((company) => Promise.race([board(company), expired])));
    const answered = results.filter((result) => result.status === "fulfilled");
    if (!answered.length) throw new Error("no company answered");
    return answered.flatMap((result) => result.value);
  },
};
