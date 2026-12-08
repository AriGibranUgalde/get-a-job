import { isoDate } from "@/lib/jobs/dates";
import { extractMinYears, isWebUrl, modeFromText, stripHtml } from "@/lib/jobs/normalize";
import { cached, gather } from "@/lib/jobs/run";
import { allowJooble } from "@/lib/limits";
import type { Job, Source } from "@/lib/types";

type Listing = {
  id: number | string;
  title: string;
  location?: string;
  snippet?: string;
  company?: string;
  link: string;
  updated?: string;
  source?: string;
};

const BLOCKED = /(^|\.)(jobleads|cronoshare)\./i;

type Page = { jobs: Listing[] };

function post(country: string, host: string, key: string, body: string, signal: AbortSignal): Promise<Page> {
  const url = `https://${host}/api/${key}`;
  const load = async (timeout: AbortSignal) => {
    if (!(await allowJooble(country))) throw new Error(`daily limit ${host}`);
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: timeout,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`${response.status} ${host}`);
    return response.json();
  };
  return cached(`${url} ${body}`, signal, load) as Promise<Page>;
}

function toJob(listing: Listing, countries: string[]): Job {
  const title = stripHtml(listing.title);
  const location = listing.location ?? "";
  const description = stripHtml(listing.snippet ?? "");
  return {
    id: `jooble:${listing.id}`,
    source: listing.source || "Jooble",
    via: listing.source ? "Jooble" : undefined,
    title,
    company: listing.company ?? "",
    url: listing.link,
    location,
    countries,
    mode: modeFromText(`${title} ${location}`),
    minYears: extractMinYears(description),
    publishedAt: isoDate(listing.updated),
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
    const pages = await gather(terms, signal, (term, bounded) =>
      post(country, host, key, JSON.stringify({ keywords: term, location: region.trim() }), bounded),
    );
    return pages
      .flatMap((page) => page.jobs)
      .filter((listing) => !BLOCKED.test(listing.source ?? ""))
      .map((listing) => toJob(listing, general ? [] : [country]))
      .filter((job) => isWebUrl(job.url));
  },
};
