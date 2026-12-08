import companies from "@/config/ats-extra.json";
import { isoDate } from "@/lib/jobs/dates";
import { countryCode, extractMinYears, isWebUrl, stripHtml } from "@/lib/jobs/normalize";
import { cached, gather } from "@/lib/jobs/run";
import type { Company } from "@/lib/sources/companies";
import type { Job, Source, WorkMode } from "@/lib/types";

const MAX_JOBS = 800;
const MAX_DESCRIPTION = 8000;
const WAIT_MS = 6000;

const MODES: Record<string, WorkMode> = { onsite: "onsite", hybrid: "hybrid", fully: "remote", temporary: "remote" };

const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? "";

function toJob(item: string, company: string): Job {
  const places = [...item.matchAll(/<tt:location>([\s\S]*?)<\/tt:location>/g)].map(([, place]) => ({
    city: stripHtml(tag(place, "tt:city") || tag(place, "tt:name")),
    country: stripHtml(tag(place, "tt:country")),
  }));
  const location = [...new Set(places.map(({ city, country }) => [city, country].filter(Boolean).join(", ")))].join("; ");
  const codes = places.map((place) => countryCode(place.country));
  const description = stripHtml(tag(item, "description"));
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
    publishedAt: isoDate(tag(item, "pubDate")),
    description: description.slice(0, MAX_DESCRIPTION),
  };
}

function board({ slug, name }: Company, signal: AbortSignal): Promise<Job[]> {
  const url = `https://${slug}.teamtailor.com/jobs.rss?per_page=${MAX_JOBS}`;
  const load = async (timeout: AbortSignal) => {
    const response = await fetch(url, { signal: timeout, cache: "no-store" });
    const xml = response.ok ? await response.text() : "";
    if (!xml.includes("<rss")) throw new Error(`${response.status} ${new URL(url).host}`);
    return xml
      .split("<item>")
      .slice(1, MAX_JOBS + 1)
      .map((item) => toJob(item, name))
      .filter((job) => isWebUrl(job.url));
  };
  return cached(url, signal, load) as Promise<Job[]>;
}

export const teamtailor: Source = {
  name: "Teamtailor",
  async search(_criteria, signal) {
    return (await gather(companies.teamtailor, signal, board, WAIT_MS)).flat();
  },
};
