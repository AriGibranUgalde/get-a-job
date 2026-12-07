import type { Criteria, WorkMode } from "@/lib/types";

const LINKEDIN_MODE: Record<WorkMode, string> = { onsite: "1", remote: "2", hybrid: "3" };

export function externalLinks({ terms, profile, modes, country, region }: Criteria) {
  const term = terms[0] ?? profile.title;
  const countryName = country ? new Intl.DisplayNames(["en"], { type: "region" }).of(country) : "";
  const linkedin = new URLSearchParams({ keywords: term });
  const location = [region, countryName].filter(Boolean).join(", ");
  if (location) linkedin.set("location", location);
  if (modes.length) linkedin.set("f_WT", modes.map((mode) => LINKEDIN_MODE[mode]).join(","));
  return [
    { name: "LinkedIn", url: `https://www.linkedin.com/jobs/search/?${linkedin}` },
    { name: "Workana", url: `https://www.workana.com/jobs?${new URLSearchParams({ query: term })}` },
  ];
}
