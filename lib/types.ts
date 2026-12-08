export type WorkMode = "remote" | "hybrid" | "onsite";

export type Profile = {
  title: string;
  relatedTitles: string[];
  yearsExperience: number;
  skills: string[];
  languages: string[];
  country: string;
};

export type Criteria = {
  profile: Profile;
  modes: WorkMode[];
  country: string;
  region: string;
  locale: string;
  terms: string[];
};

export type Job = {
  id: string;
  source: string;
  via?: string;
  title: string;
  company: string;
  url: string;
  location: string;
  countries: string[];
  mode: WorkMode | null;
  minYears: number | null;
  publishedAt: string | null;
  description: string;
};

export type Source = {
  name: string;
  search: (criteria: Criteria, signal: AbortSignal) => Promise<Job[]>;
};

export type Score = { id: string; score: number; reason: string; missing: string[] };

export type RankedJob = Job & {
  score: number | null;
  reason: string | null;
  missing: string[];
  overYears: boolean;
};

export type Warning = { code: "source_failed" | "source_partial" | "ai_unavailable"; detail: string };

export type SearchResponse = {
  jobs: RankedJob[];
  warnings: Warning[];
  links: { name: string; url: string }[];
};
