import companies from "@/config/ats-extra.json";
import { extractMinYears, isWebUrl, modeFromText, stripHtml } from "@/lib/jobs/normalize";
import { fromCompanies } from "@/lib/sources/companies";
import type { Job, Source } from "@/lib/types";

type Listing = {
  id: string;
  text: string;
  hostedUrl: string;
  country?: string | null;
  workplaceType?: string;
  categories?: { location?: string; allLocations?: string[] };
  createdAt?: number;
  descriptionPlain?: string;
  lists?: { text?: string; content?: string }[];
};

export const MANY_COUNTRIES = /europe|america\b|americas|latam|latin|emea|apac|anywhere|worldwide|global/i;

function toJob(listing: Listing, company: string): Job {
  const places = listing.categories?.allLocations ?? [];
  const location = places.join("; ") || (listing.categories?.location ?? "");
  const lists = (listing.lists ?? []).map((list) => `${list.text ?? ""} ${list.content ?? ""}`);
  const description = stripHtml([listing.descriptionPlain ?? "", ...lists].join(" "));
  const single = places.length <= 1 && !MANY_COUNTRIES.test(location);
  return {
    id: `lever:${listing.id}`,
    source: "Lever",
    title: listing.text,
    company,
    url: listing.hostedUrl,
    location,
    countries: single && listing.country ? [listing.country] : [],
    mode: modeFromText(listing.workplaceType ?? ""),
    minYears: extractMinYears(description),
    publishedAt: listing.createdAt ? new Date(listing.createdAt).toISOString() : null,
    description,
  };
}

export const lever: Source = {
  name: "Lever",
  async search(_criteria, signal) {
    const boards = await fromCompanies<Listing[]>(
      companies.lever,
      (slug) => `https://api.lever.co/v0/postings/${slug}?mode=json`,
      signal,
    );
    return boards.flatMap(({ company, data }) => data.map((job) => toJob(job, company.name))).filter((job) => isWebUrl(job.url));
  },
};
