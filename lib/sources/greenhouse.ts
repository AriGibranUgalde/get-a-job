import companies from "@/config/companies.json";
import { countryCode, extractMinYears, modeFromText, stripHtml } from "@/lib/jobs/normalize";
import { fromCompanies } from "@/lib/sources/companies";
import type { Job, Source, WorkMode } from "@/lib/types";

type Listing = {
  id: number;
  title: string;
  company_name?: string;
  absolute_url: string;
  location?: { name?: string };
  first_published?: string | null;
  content?: string;
  metadata?: { name: string; value: unknown }[] | null;
};

const MODE_ONLY = /^(?:hybrid|distributed|in-office)$/i;
const MODE_FIELDS = ["Workplace Type", "Working Model Eligibility"];
const STATED_MODE = /(?:#LI-|\bmode\s*:\s*)(remote|hybrid|on-?site)\b(?!\s*(?:\/|or\b))/gi;
const TITLE_MODE = /\((remote|hybrid)\)/gi;

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

const field = (listing: Listing, names: string[]) =>
  (listing.metadata ?? [])
    .filter((entry) => names.includes(entry.name))
    .flatMap((entry) => entry.value)
    .filter((value): value is string => typeof value === "string");

function wordMode(word: string): WorkMode | null {
  if (/flexible/i.test(word)) return "hybrid";
  if (/in.office/i.test(word)) return "onsite";
  return /distributed/i.test(word) ? "remote" : modeFromText(word);
}

function onlyMode(words: string[]): WorkMode | null {
  const modes = new Set(words.map(wordMode));
  return modes.size === 1 ? [...modes][0] : null;
}

function modeOf(listing: Listing, segments: string[], description: string): WorkMode | null {
  if (segments.length && segments.every((segment) => MODE_ONLY.test(segment))) return onlyMode(segments);
  const location = segments.join("; ");
  const known = modeFromText(location) ?? onlyMode(field(listing, MODE_FIELDS));
  if (known || /office.based/i.test(location)) return known;
  if (segments.length && segments.every((segment) => /^home.based/i.test(segment))) return "remote";
  const stated = [...listing.title.matchAll(TITLE_MODE), ...description.matchAll(STATED_MODE)];
  return onlyMode(stated.map((match) => match[1]));
}

function countriesOf(location: string): string[] {
  const codes = location.split(/[;|•/]/).map((place) => {
    const parts = place.split(",").map(countryCode);
    const last = parts.at(-1) ?? null;
    return parts.every((code) => code === null || code === last) ? last : null;
  });
  return codes.every((code) => code !== null) ? [...new Set(codes)] : [];
}

function toJob(listing: Listing, company: string): Job {
  const segments = tidy(listing.location?.name ?? "").split(";").map((segment) => segment.trim()).filter(Boolean);
  const posted = segments.every((segment) => MODE_ONLY.test(segment)) ? field(listing, ["Job Posting Location"]) : [];
  const location = (posted.length ? posted : segments).join("; ");
  const description = stripHtml(listing.content ?? "");
  return {
    id: `greenhouse:${listing.id}`,
    source: "Greenhouse",
    title: tidy(listing.title),
    company: listing.company_name ?? company,
    url: listing.absolute_url,
    location,
    countries: countriesOf(location),
    mode: modeOf(listing, segments, description),
    minYears: extractMinYears(description),
    publishedAt: listing.first_published ? new Date(listing.first_published).toISOString() : null,
    description,
  };
}

export const greenhouse: Source = {
  name: "Greenhouse",
  search(_criteria, signal) {
    return fromCompanies(
      companies.greenhouse,
      (slug) => `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`,
      (data: { jobs: Listing[] }, company) => data.jobs.map((job) => toJob(job, company)),
      signal,
    );
  },
};
