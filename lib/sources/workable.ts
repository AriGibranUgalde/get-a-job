import companies from "@/config/ats-extra.json";
import { extractMinYears, stripHtml } from "@/lib/jobs/normalize";
import { fromCompanies } from "@/lib/sources/companies";
import type { Job, Source } from "@/lib/types";

type Place = { country?: string; countryCode?: string; city?: string; region?: string; hidden?: boolean };

type Listing = {
  shortcode: string;
  title: string;
  url: string;
  telecommuting?: boolean;
  published_on?: string | null;
  locations?: Place[];
  description?: string | null;
};

function toJob(listing: Listing, company: string): Job {
  const places = listing.locations ?? [];
  const location = places
    .map(({ city, region, country, hidden }) => (hidden ? [country] : [city, region, country]).filter(Boolean).join(", "))
    .filter(Boolean)
    .join("; ");
  const codes = places.map((place) => place.countryCode ?? "");
  const description = stripHtml(listing.description ?? "");
  return {
    id: `workable:${listing.shortcode}`,
    source: "Workable",
    title: listing.title,
    company,
    url: listing.url,
    location,
    countries: codes.every(Boolean) ? [...new Set(codes)] : [],
    mode: listing.telecommuting ? "remote" : null,
    minYears: extractMinYears(description),
    publishedAt: listing.published_on ? new Date(listing.published_on).toISOString() : null,
    description,
  };
}

export const workable: Source = {
  name: "Workable",
  search(_criteria, signal) {
    return fromCompanies(
      companies.workable,
      (slug) => `https://www.workable.com/api/accounts/${slug}?details=true`,
      (data: { jobs: Listing[] }, company) => data.jobs.map((job) => toJob(job, company)),
      signal,
    );
  },
};
