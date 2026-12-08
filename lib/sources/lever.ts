import companies from "@/config/ats-extra.json";
import { isoDate } from "@/lib/jobs/dates";
import { extractMinYears, modeFromText, stripHtml } from "@/lib/jobs/normalize";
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
    publishedAt: isoDate(listing.createdAt),
    description,
  };
}

export const lever: Source = {
  name: "Lever",
  search(_criteria, signal) {
    return fromCompanies(
      companies.lever,
      (slug) => `https://api.lever.co/v0/postings/${slug}?mode=json`,
      (data: Listing[], company) => data.map((job) => toJob(job, company)),
      signal,
    );
  },
};
