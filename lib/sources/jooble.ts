import { extractMinYears, isWebUrl, modeFromText, stripHtml } from "@/lib/jobs/normalize";
import type { Job, Source } from "@/lib/types";

type Listing = {
  id: number | string;
  title: string;
  location?: string;
  snippet?: string;
  company?: string;
  link: string;
  updated?: string;
};

type Page = { jobs: Listing[] };

const TTL_MS = 3_600_000;
const MAX_ENTRIES = 200;
const cache = new Map<string, { expires: number; page: Page }>();

async function post(host: string, key: string, body: string, signal: AbortSignal): Promise<Page> {
  const id = `${key} ${body}`;
  const hit = cache.get(id);
  if (hit && hit.expires > Date.now()) return hit.page;
  const response = await fetch(`https://${host}/api/${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal,
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`${response.status} ${host}`);
  const page = (await response.json()) as Page;
  cache.delete(id);
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
  cache.set(id, { expires: Date.now() + TTL_MS, page });
  return page;
}

function toJob(listing: Listing, countries: string[]): Job {
  const title = stripHtml(listing.title);
  const location = listing.location ?? "";
  const description = stripHtml(listing.snippet ?? "");
  const published = new Date(listing.updated ?? "");
  return {
    id: `jooble:${listing.id}`,
    source: "Jooble",
    title,
    company: listing.company ?? "",
    url: listing.link,
    location,
    countries,
    mode: modeFromText(`${title} ${location}`),
    minYears: extractMinYears(description),
    publishedAt: Number.isNaN(published.getTime()) ? null : published.toISOString(),
    description,
  };
}

export const jooble: Source = {
  name: "Jooble",
  async search({ country, region, terms }, signal) {
    const configured = process.env.JOOBLE_KEYS?.trim() || "{}";
    const keys: Record<string, string> = configured.startsWith("{") ? JSON.parse(configured) : { US: configured };
    const key = keys[country];
    if (!key) return [];
    const general = country === "US";
    const host = general ? "jooble.org" : `${country.toLowerCase()}.jooble.org`;
    const pages = await Promise.all(
      terms.map((term) => post(host, key, JSON.stringify({ keywords: term, location: region.trim() }), signal)),
    );
    return pages.flatMap((page) => page.jobs.map((listing) => toJob(listing, general ? [] : [country]))).filter((job) => isWebUrl(job.url));
  },
};
