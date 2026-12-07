import { countryCode, fold } from "@/lib/jobs/normalize";
import type { Criteria, Job, RankedJob } from "@/lib/types";

export function dedupe(jobs: Job[]): Job[] {
  const seen = new Map<string, Job>();
  for (const job of jobs) {
    const key = [job.title, job.company, job.location].map((part) => fold(part).replace(/[^\p{L}\p{N}]/gu, "")).join("|");
    if (!seen.has(key)) seen.set(key, job);
  }
  return [...seen.values()];
}

const namesPlace = (location: string) =>
  location.split(/[,;]/).some((part) => part.trim() && countryCode(part) === null);

export function filterJobs(jobs: Job[], { modes, country, region }: Criteria): Job[] {
  return jobs.filter((job) => {
    if (job.mode && modes.length && !modes.includes(job.mode)) return false;
    if (country && job.countries.length && !job.countries.includes(country)) return false;
    if (!region.trim() || job.mode === "remote" || !namesPlace(job.location)) return true;
    return fold(job.location).includes(fold(region));
  });
}

const IGNORED = new Set(["and", "the", "for", "del", "con", "para", "senior", "junior", "semi"]);

const words = (text: string) => fold(text).split(/[^\p{L}\p{N}+#.]+/u).filter(Boolean);

const mentions = (text: string, phrase: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}+#])`, "u").test(text);

export function rankLocally(jobs: Job[], { profile, terms, country }: Criteria): RankedJob[] {
  const wanted = new Set(
    [profile.title, ...profile.relatedTitles, ...terms].flatMap(words).filter((word) => word.length >= 3 && !IGNORED.has(word)),
  );
  const skills = profile.skills.map(fold).filter(Boolean);

  return jobs
    .map((job) => {
      const title = new Set(words(job.title));
      const text = fold(`${job.title} ${job.description}`);
      const titleHits = [...wanted].filter((word) => title.has(word)).length;
      const skillHits = skills.filter((skill) => mentions(text, skill)).length;
      const overYears = job.minYears !== null && job.minYears > profile.yearsExperience;
      const unknownCountry = Boolean(country) && !job.countries.length;
      const weight = titleHits * 3 + Math.min(skillHits, 6) - (overYears ? 4 : 0) - (unknownCountry ? 2 : 0);
      return { job, weight, related: titleHits + skillHits > 0, overYears };
    })
    .filter((entry) => entry.related)
    .sort((a, b) => b.weight - a.weight || (b.job.publishedAt ?? "").localeCompare(a.job.publishedAt ?? ""))
    .map(({ job, overYears }) => ({ ...job, score: null, reason: null, missing: [], overYears }));
}
