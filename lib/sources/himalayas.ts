import { isoDate } from "@/lib/jobs/dates";
import { countryCode, extractMinYears, isWebUrl, stripHtml } from "@/lib/jobs/normalize";
import { cachedJson, gather } from "@/lib/jobs/run";
import type { Job, Source } from "@/lib/types";

type Listing = {
  guid: string;
  title: string;
  companyName: string;
  applicationLink: string;
  locationRestrictions: string[] | null;
  pubDate: number | null;
  expiryDate: number | null;
  description: string | null;
};

function toJob(listing: Listing): Job {
  const description = stripHtml(listing.description ?? "");
  const places = listing.locationRestrictions ?? [];
  const codes = places.map(countryCode).filter((code) => code !== null);
  return {
    id: `himalayas:${listing.guid}`,
    source: "Himalayas",
    title: listing.title,
    company: listing.companyName,
    url: listing.applicationLink,
    location: places.join(", "),
    countries: codes.length === places.length ? codes : [],
    mode: "remote",
    minYears: extractMinYears(description),
    publishedAt: isoDate((listing.pubDate ?? 0) * 1000),
    description,
  };
}

export const himalayas: Source = {
  name: "Himalayas",
  async search({ terms, country }, signal) {
    const pages = await gather(terms, signal, (term, bounded) => {
      const query = new URLSearchParams({ q: term, ...(country && { country }) });
      return cachedJson(`https://himalayas.app/jobs/api/search?${query}`, bounded) as Promise<{ jobs: Listing[] }>;
    });
    return pages
      .flatMap((page) => page.jobs)
      .filter((listing) => !listing.expiryDate || listing.expiryDate * 1000 > Date.now())
      .map(toJob)
      .filter((job) => isWebUrl(job.url));
  },
};
