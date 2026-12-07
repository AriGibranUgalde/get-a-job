import { cachedJson } from "@/lib/jobs/run";
import { isWebUrl } from "@/lib/jobs/normalize";
import type { Job } from "@/lib/types";

export type Company = { slug: string; name: string };

const MAX_DESCRIPTION = 8000;

export async function fromCompanies<T>(
  companies: Company[],
  url: (slug: string) => string,
  toJobs: (data: T, company: string) => Job[],
  signal: AbortSignal,
  perCompanyMs = 6000,
): Promise<Job[]> {
  const bounded = AbortSignal.any([signal, AbortSignal.timeout(perCompanyMs)]);
  const results = await Promise.allSettled(
    companies.map(
      (company) =>
        cachedJson(url(company.slug), bounded, 3600, (data) =>
          toJobs(data as T, company.name)
            .filter((job) => isWebUrl(job.url))
            .map((job) => ({ ...job, description: job.description.slice(0, MAX_DESCRIPTION) })),
        ) as Promise<Job[]>,
    ),
  );
  const answered = results.filter((result) => result.status === "fulfilled");
  if (companies.length && !answered.length) throw new Error("no company answered");
  return answered.flatMap((result) => result.value);
}
