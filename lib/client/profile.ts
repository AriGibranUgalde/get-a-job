import { countryOptions } from "@/lib/client/countries";
import { MAX_LANGUAGES, uniqueLanguages } from "@/lib/client/languages";
import type { Profile, WorkMode } from "@/lib/types";

export const WORK_MODES: WorkMode[] = ["remote", "hybrid", "onsite"];

export type Draft = {
  title: string;
  relatedTitles: string;
  yearsExperience: string;
  skills: string;
  languages: string[];
  detectedCountry: string;
  modes: WorkMode[];
  country: string;
  region: string;
};

export type SearchRequest = { profile: Profile; modes: WorkMode[]; country: string; region: string; locale: string };

export const emptyDraft: Draft = {
  title: "",
  relatedTitles: "",
  yearsExperience: "",
  skills: "",
  languages: [],
  detectedCountry: "",
  modes: [],
  country: "",
  region: "",
};

export const draftFromProfile = (draft: Draft, profile: Profile): Draft => ({
  ...draft,
  title: profile.title,
  relatedTitles: profile.relatedTitles.join(", "),
  yearsExperience: String(profile.yearsExperience),
  skills: profile.skills.join(", "),
  languages: uniqueLanguages(profile.languages),
  detectedCountry: profile.country,
  country: profile.country || draft.country,
});

export function browserCountry(languages: readonly string[]): string {
  const known = new Set(countryOptions("en").map((option) => option.code));
  for (const tag of languages) {
    try {
      const { region } = new Intl.Locale(tag);
      if (region && known.has(region)) return region;
    } catch {}
  }
  return "MX";
}

const list = (text: string, max: number) =>
  text.split(/[,;\n،、，]/).map((item) => item.trim().slice(0, 80)).filter(Boolean).slice(0, max);

export const searchRequest = (draft: Draft, locale: string): SearchRequest => ({
  profile: {
    title: draft.title.trim().slice(0, 80),
    relatedTitles: list(draft.relatedTitles, 5),
    yearsExperience: Math.min(60, Math.max(0, Math.round(Number(draft.yearsExperience)) || 0)),
    skills: list(draft.skills, 25),
    languages: draft.languages.slice(0, MAX_LANGUAGES),
    country: draft.detectedCountry || draft.country,
  },
  modes: WORK_MODES.filter((mode) => draft.modes.includes(mode)),
  country: draft.country,
  region: draft.region.trim().slice(0, 80),
  locale,
});
