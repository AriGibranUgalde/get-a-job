import { isoDate } from "@/lib/jobs/dates";
import { countryCode, extractMinYears, isWebUrl, stripHtml } from "@/lib/jobs/normalize";
import { cachedJson, gather } from "@/lib/jobs/run";
import type { Job, Source } from "@/lib/types";

type Listing = {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  jobGeo: string | null;
  pubDate: string | null;
  jobDescription: string | null;
};

function toJob(listing: Listing): Job {
  const description = stripHtml(listing.jobDescription ?? "");
  const places = stripHtml(listing.jobGeo ?? "").split(",").map((place) => place.trim()).filter(Boolean);
  const codes = places.map(countryCode).filter((code) => code !== null);
  return {
    id: `jobicy:${listing.id}`,
    source: "Jobicy",
    title: stripHtml(listing.jobTitle),
    company: stripHtml(listing.companyName),
    url: listing.url,
    location: places.join(", "),
    countries: codes.length === places.length ? codes : [],
    mode: "remote",
    minYears: extractMinYears(description),
    publishedAt: isoDate(listing.pubDate),
    description,
  };
}

export const jobicy: Source = {
  name: "Jobicy",
  async search({ terms }, signal) {
    const usable = terms.filter((term) => term.length >= 2 && term.length <= 140);
    const pages = await gather(usable, signal, (term, bounded) => {
      const query = new URLSearchParams({ tag: term, count: "50" });
      return cachedJson(`https://jobicy.com/api/jobs?${query}`, bounded) as Promise<{ jobs: Listing[] }>;
    });
    return pages.flatMap((page) => page.jobs.map(toJob)).filter((job) => isWebUrl(job.url));
  },
};
