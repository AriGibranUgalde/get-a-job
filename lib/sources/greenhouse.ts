import companies from "@/config/companies.json";
import { countryCode, extractMinYears, isWebUrl, modeFromText, stripHtml } from "@/lib/jobs/normalize";
import { fromCompanies } from "@/lib/sources/companies";
import type { Job, Source } from "@/lib/types";

type Listing = {
  id: number;
  title: string;
  company_name?: string;
  absolute_url: string;
  location?: { name?: string };
  first_published?: string | null;
  content?: string;
};

function toJob(listing: Listing, company: string): Job {
  const location = listing.location?.name ?? "";
  const description = stripHtml(listing.content ?? "");
  const places = location.split(";").map((place) => countryCode(place.split(",").at(-1) ?? ""));
  return {
    id: `greenhouse:${listing.id}`,
    source: "Greenhouse",
    title: listing.title,
    company: listing.company_name ?? company,
    url: listing.absolute_url,
    location,
    countries: places.every((code) => code !== null) ? [...new Set(places)] : [],
    mode: modeFromText(location),
    minYears: extractMinYears(description),
    publishedAt: listing.first_published ? new Date(listing.first_published).toISOString() : null,
    description,
  };
}

export const greenhouse: Source = {
  name: "Greenhouse",
  async search(_criteria, signal) {
    const boards = await fromCompanies<{ jobs: Listing[] }>(
      companies.greenhouse,
      (slug) => `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`,
      signal,
    );
    return boards.flatMap(({ company, data }) => data.jobs.map((job) => toJob(job, company.name))).filter((job) => isWebUrl(job.url));
  },
};
