import companies from "@/config/ats-extra.json";
import { countryCode, extractMinYears, isWebUrl, modeFromText, stripHtml } from "@/lib/jobs/normalize";
import { fromCompanies } from "@/lib/sources/companies";
import { MANY_COUNTRIES } from "@/lib/sources/lever";
import type { Job, Source } from "@/lib/types";

type Place = { location?: string; address?: { postalAddress?: { addressCountry?: string } } | null };

type Listing = Place & {
  id: string;
  title: string;
  jobUrl: string;
  workplaceType?: string | null;
  isRemote?: boolean | null;
  isListed?: boolean;
  publishedAt?: string | null;
  secondaryLocations?: Place[];
  descriptionPlain?: string;
};

function toJob(listing: Listing, company: string): Job {
  const places = [listing, ...(listing.secondaryLocations ?? [])];
  const location = places.map((place) => place.location).filter(Boolean).join("; ");
  const codes = places.map((place) => countryCode(place.address?.postalAddress?.addressCountry ?? ""));
  const known = !MANY_COUNTRIES.test(listing.location ?? "") && codes.every((code) => code !== null);
  const description = stripHtml(listing.descriptionPlain ?? "");
  return {
    id: `ashby:${listing.id}`,
    source: "Ashby",
    title: listing.title,
    company,
    url: listing.jobUrl,
    location,
    countries: known ? [...new Set(codes)] : [],
    mode: modeFromText(listing.workplaceType ?? "") ?? (listing.isRemote ? "remote" : null),
    minYears: extractMinYears(description),
    publishedAt: listing.publishedAt ? new Date(listing.publishedAt).toISOString() : null,
    description,
  };
}

export const ashby: Source = {
  name: "Ashby",
  async search(_criteria, signal) {
    const boards = await fromCompanies<{ jobs: Listing[] }>(
      companies.ashby,
      (slug) => `https://api.ashbyhq.com/posting-api/job-board/${slug}`,
      signal,
    );
    return boards
      .flatMap(({ company, data }) => data.jobs.filter((job) => job.isListed !== false).map((job) => toJob(job, company.name)))
      .filter((job) => isWebUrl(job.url));
  },
};
