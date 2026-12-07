import { countryCode, extractMinYears, isWebUrl, stripHtml } from "@/lib/jobs/normalize";
import { cachedJson } from "@/lib/jobs/run";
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
    publishedAt: listing.pubDate ? new Date(listing.pubDate).toISOString() : null,
    description,
  };
}

export const jobicy: Source = {
  name: "Jobicy",
  async search({ terms }, signal) {
    const pages = await Promise.all(
      terms
        .filter((term) => term.length >= 2 && term.length <= 140)
        .map((term) => {
          const query = new URLSearchParams({ tag: term, count: "50" });
          return cachedJson(`https://jobicy.com/api/jobs?${query}`, signal) as Promise<{ jobs: Listing[] }>;
        }),
    );
    return pages.flatMap((page) => page.jobs.map(toJob)).filter((job) => isWebUrl(job.url));
  },
};
