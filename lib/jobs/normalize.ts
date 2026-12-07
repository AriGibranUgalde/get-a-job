import type { WorkMode } from "@/lib/types";

export const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

const decode = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] !== "#") return NAMED[code.toLowerCase()] ?? match;
    const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point <= 0x10ffff ? String.fromCodePoint(point) : match;
  });

export const stripHtml = (html: string) =>
  decode(decode(html).replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

const YEARS = /(\d{1,2})\s*(?:\+|(?:-|–|a|to|à|bis)\s*\d{1,2})?\s*\+?\s*(?:years?|yrs?|anos?|ans|jahren?|anni)\b/g;
const EXPERIENCE = /experien|esperienz|erfahrung/;

export function extractMinYears(text: string): number | null {
  const folded = fold(text);
  for (const match of folded.matchAll(YEARS)) {
    const years = Number(match[1]);
    const around = folded.slice(Math.max(0, match.index - 60), match.index + match[0].length + 60);
    if (years <= 20 && EXPERIENCE.test(around)) return years;
  }
  return null;
}

const LANGUAGES = ["en", "es", "pt", "fr", "de", "it"];
const NOT_COUNTRIES = ["EU", "EZ", "UN", "QO", "XA", "XB", "ZZ"];

let names: Map<string, string> | undefined;

function countryNames(): Map<string, string> {
  const map = new Map([["usa", "US"], ["uk", "GB"], ["united states of america", "US"]]);
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (const language of LANGUAGES) {
    const display = new Intl.DisplayNames([language], { type: "region", fallback: "none" });
    for (const first of letters) {
      for (const second of letters) {
        const code = first + second;
        const name = display.of(code);
        if (name && !NOT_COUNTRIES.includes(code) && new Intl.Locale(`und-${code}`).region === code) map.set(fold(name), code);
      }
    }
  }
  map.delete("georgia");
  return map;
}

export const allCountryNames = (): ReadonlyMap<string, string> => (names ??= countryNames());

export const countryCode = (name: string): string | null => allCountryNames().get(fold(name)) ?? null;

export function modeFromText(text: string): WorkMode | null {
  const folded = fold(text);
  if (/hybrid|hibrid/.test(folded)) return "hybrid";
  if (/remote|remoto|teletrabajo|home office/.test(folded)) return "remote";
  return /on.?site|presencial/.test(folded) ? "onsite" : null;
}

export function isWebUrl(url: string): boolean {
  return URL.canParse(url) && ["http:", "https:"].includes(new URL(url).protocol);
}
