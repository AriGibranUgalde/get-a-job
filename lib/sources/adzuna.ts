import { extractMinYears, isWebUrl, modeFromText, stripHtml } from "@/lib/jobs/normalize";
import { cachedJson } from "@/lib/jobs/run";
import type { Job, Source } from "@/lib/types";

type Listing = {
  id: string;
  title: string;
  description?: string;
  created?: string;
  redirect_url: string;
  company?: { display_name?: string };
  location?: { display_name?: string };
};

const COUNTRIES = ["AT", "AU", "BE", "BR", "CA", "CH", "DE", "ES", "FR", "GB", "IN", "IT", "MX", "NL", "NZ", "PL", "SG", "US", "ZA"];

function toJob(listing: Listing, country: string): Job {
  const title = stripHtml(listing.title);
  const location = listing.location?.display_name ?? "";
  const description = stripHtml(listing.description ?? "");
  const published = new Date(listing.created ?? "");
  return {
    id: `adzuna:${listing.id}`,
    source: "Adzuna",
    title,
    company: listing.company?.display_name ?? "",
    url: listing.redirect_url,
    location,
    countries: [country],
    mode: modeFromText(`${title} ${location}`),
    minYears: extractMinYears(description),
    publishedAt: Number.isNaN(published.getTime()) ? null : published.toISOString(),
    description,
  };
}

export const adzuna: Source = {
  name: "Adzuna",
  async search({ country, region, terms }, signal) {
    const { ADZUNA_APP_ID: id, ADZUNA_APP_KEY: key } = process.env;
    if (!id || !key || !COUNTRIES.includes(country)) return [];
    const pages = await Promise.all(
      terms.map((term) => {
        const query = new URLSearchParams({ app_id: id, app_key: key, what: term, results_per_page: "50" });
        if (region.trim()) query.set("where", region.trim());
        const url = `https://api.adzuna.com/v1/api/jobs/${country.toLowerCase()}/search/1?${query}`;
        return cachedJson(url, signal) as Promise<{ results: Listing[] }>;
      }),
    );
    return pages.flatMap((page) => page.results.map((listing) => toJob(listing, country))).filter((job) => isWebUrl(job.url));
  },
};
