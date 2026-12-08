import type { Option } from "@/lib/client/places";
import { fold } from "@/lib/jobs/normalize";

export const MAX_LANGUAGES = 8;

const COMMON = "es en fr de pt it zh ja ko ru ar hi bn ur id vi th tr nl sv no da fi pl cs hu ro el he uk fa sw ca eu gl nah yua qu".split(" ");
const READ_IN = ["es", "en", "pt", "fr", "de", "it"];
const ALIASES: Record<string, string> = { castellano: "es", mandarin: "zh" };
const cache = new Map<string, Map<string, string>>();
const LEVELS =
  /(?<![\p{L}\p{N}])(?:[abc][12]\+?|nivel|level|basico|basica|basic|intermedio|intermedia|intermediate|upper|avanzado|avanzada|advanced|nativo|nativa|native|fluido|fluida|fluent)(?![\p{L}\p{N}])/gu;
const EDGES = /^[\s\p{P}+]+|[\s\p{P}+]+$/gu;

const nameOf = (code: string, locale: string) => new Intl.DisplayNames([locale], { type: "language", fallback: "none" }).of(code);

const namesOf = (code: string, locale: string) =>
  [locale, ...READ_IN, code].flatMap((language) => nameOf(code, language) ?? []).map(fold);

function codes(locale: string) {
  let known = cache.get(locale);
  if (!known) {
    known = new Map([...Object.entries(ALIASES), ...COMMON.flatMap((code) => namesOf(code, locale).map((name) => [name, code] as const))]);
    cache.set(locale, known);
  }
  return known;
}

function key(name: string, locale: string) {
  const bare = fold(name.replace(/\([^)]*\)/g, "")).replace(LEVELS, "").replace(EDGES, "") || fold(name);
  return codes(locale).get(bare) ?? bare;
}

export const hasLanguage = (list: string[], name: string, locale = "es") => list.some((item) => key(item, locale) === key(name, locale));

export function addLanguage(list: string[], name: string, locale = "es"): string[] {
  const added = name.trim().slice(0, 80);
  if (!added || list.length >= MAX_LANGUAGES || hasLanguage(list, added, locale)) return list;
  return [...list, added];
}

export const uniqueLanguages = (names: string[]) => names.reduce<string[]>((list, name) => addLanguage(list, name), []);

export function languageChoices(chosen: string[], locale: string): Option[] {
  return COMMON.flatMap((code) => {
    const name = nameOf(code, locale) ?? nameOf(code, "en");
    if (!name || hasLanguage(chosen, name, locale)) return [];
    const value = name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
    return [{ value, label: value, terms: namesOf(code, locale) }];
  }).sort((a, b) => a.value.localeCompare(b.value, locale));
}

export function leaveLanguage(list: string[], typed: string, locale: string): string[] {
  const complete = languageChoices(list, locale).find((option) => hasLanguage([option.value], typed, locale));
  return complete ? addLanguage(list, complete.value, locale) : list;
}
