import { isoDate } from "@/lib/jobs/dates";
import { countryCode, extractMinYears, isWebUrl, stripHtml } from "@/lib/jobs/normalize";
import { cachedJson, gather } from "@/lib/jobs/run";
import type { Job, Source, WorkMode } from "@/lib/types";

type Listing = {
  id: string;
  attributes: {
    title: string;
    description: string | null;
    functions: string | null;
    desirable: string | null;
    remote_modality: string | null;
    countries: string[] | null;
    published_at: number | null;
    company?: { data?: { attributes?: { name?: string } } };
  };
  links: { public_url: string };
};

const MODES: Record<string, WorkMode> = {
  hybrid: "hybrid",
  fully_remote: "remote",
  remote_local: "remote",
  temporarily_remote: "remote",
  no_remote: "onsite",
};

function toJob({ id, attributes, links }: Listing): Job {
  const description = stripHtml([attributes.description, attributes.functions, attributes.desirable].filter(Boolean).join(" "));
  const countries = attributes.countries ?? [];
  const anywhere = attributes.remote_modality === "fully_remote";
  return {
    id: `getonbrd:${id}`,
    source: "Get on Board",
    title: attributes.title,
    company: attributes.company?.data?.attributes?.name ?? "",
    url: links.public_url,
    location: countries.join(", "),
    countries: anywhere ? [] : countries.map(countryCode).filter((code) => code !== null),
    mode: MODES[attributes.remote_modality ?? ""] ?? null,
    minYears: extractMinYears(description),
    publishedAt: isoDate((attributes.published_at ?? 0) * 1000),
    description,
  };
}

export const getonbrd: Source = {
  name: "Get on Board",
  async search(criteria, signal) {
    const pages = await gather(criteria.terms, signal, (term, bounded) => {
      const query = new URLSearchParams({ query: term, per_page: "50", expand: '["company"]' });
      return cachedJson(`https://www.getonbrd.com/api/v0/search/jobs?${query}`, bounded) as Promise<{ data: Listing[] }>;
    });
    return pages.flatMap((page) => page.data.map(toJob)).filter((job) => isWebUrl(job.url));
  },
};
