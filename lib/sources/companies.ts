import { cachedJson } from "@/lib/jobs/run";

export type Company = { slug: string; name: string };

export async function fromCompanies<T>(
  companies: Company[],
  url: (slug: string) => string,
  signal: AbortSignal,
  perCompanyMs = 6000,
) {
  const bounded = AbortSignal.any([signal, AbortSignal.timeout(perCompanyMs)]);
  const results = await Promise.allSettled(
    companies.map(async (company) => ({ company, data: (await cachedJson(url(company.slug), bounded)) as T })),
  );
  const answered = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
  if (companies.length && !answered.length) throw new Error("no company answered");
  return answered;
}
