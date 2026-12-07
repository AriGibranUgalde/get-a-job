import { allCountryNames, fold } from "@/lib/jobs/normalize";
import { mexicanPlaces } from "@/lib/jobs/regions";
import type { Job } from "@/lib/types";

export type Placement = "in" | "out" | "unknown";

const US_CODES = new Set(
  ("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI " +
    "SC SD TN TX UT VT VA WA WV WI WY DC").split(" "),
);
const CANADIAN_CODES = new Set("AB BC MB NB NS ON PE QC SK YT NT NU".split(" "));

const EXTRA_PLACES: Record<string, string> = {
  US:
    "united states|alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|hawaii|idaho|illinois|" +
    "indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|" +
    "nebraska|nevada|new hampshire|new jersey|new mexico|new york|new york city|nyc|north carolina|north dakota|ohio|oklahoma|" +
    "oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|" +
    "west virginia|wisconsin|wyoming|atlanta|austin|boston|chicago|dallas|denver|detroit|houston|los angeles|miami|" +
    "minneapolis|mountain view|palo alto|philadelphia|phoenix|pittsburgh|portland|raleigh|salt lake city|san diego|" +
    "san francisco|san francisco bay area|bay area|seattle|silicon valley|sunnyvale|menlo park|redwood city",
  CA:
    "alberta|british columbia|manitoba|new brunswick|newfoundland|nova scotia|ontario|prince edward island|quebec|" +
    "saskatchewan|toronto|montreal|ottawa|calgary|edmonton|winnipeg|mississauga|waterloo",
  "US,CA": "vancouver",
  "US,GE": "georgia",
  "GB,CA": "london",
  "GB,US": "cambridge|birmingham|manchester",
  GB: "england|scotland|wales|edinburgh|glasgow|bristol|belfast",
  IE: "dublin",
  DE: "berlin|munich|hamburg|frankfurt|cologne|stuttgart",
  FR: "paris|lyon",
  ES: "madrid|barcelona",
  PT: "lisbon|porto",
  NL: "amsterdam|rotterdam|holland",
  BE: "brussels",
  CH: "zurich|geneva",
  AT: "vienna",
  PL: "warsaw|krakow|wroclaw",
  CZ: "prague|czech republic",
  RO: "bucharest|cluj",
  RS: "belgrade",
  BG: "sofia",
  HU: "budapest",
  GR: "athens",
  SE: "stockholm",
  NO: "oslo",
  DK: "copenhagen",
  FI: "helsinki",
  EE: "tallinn",
  LT: "vilnius",
  LV: "riga",
  UA: "kyiv",
  BA: "bosnia",
  TR: "turkey|istanbul",
  IL: "tel aviv",
  AE: "uae|dubai|abu dhabi",
  IN: "bangalore|bengaluru|hyderabad|pune|mumbai|delhi|new delhi|gurgaon|gurugram|noida|chennai",
  SG: "singapore",
  HK: "hong kong",
  JP: "tokyo",
  KR: "korea|seoul",
  CN: "beijing|shanghai|shenzhen",
  PH: "manila",
  VN: "ho chi minh city|hanoi",
  ID: "jakarta",
  TH: "bangkok",
  MY: "kuala lumpur",
  AU: "sydney|melbourne|brisbane",
  NZ: "auckland",
  BR: "sao paulo|rio de janeiro|campinas|curitiba|porto alegre|belo horizonte|recife|florianopolis",
  AR: "buenos aires",
  CO: "bogota|medellin",
  PE: "lima",
  UY: "montevideo",
  EG: "cairo",
  NG: "lagos",
  KE: "nairobi",
  ZA: "cape town|johannesburg",
  MX: "baja california|baja california sur",
};

const LATIN_AMERICA = "AR BO BR CL CO CR CU DO EC GT HN MX NI PA PE PR PY SV UY VE".split(" ");
const NORTH_AMERICA = ["US", "CA", "MX"];
const AMERICAS = [...LATIN_AMERICA, "US", "CA", "BS", "BB", "BZ", "GY", "HT", "JM", "SR", "TT"];
const EUROPE = (
  "AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI " +
  "SK SM UA"
).split(" ");
const ASIA_PACIFIC = "AU BD CN HK ID IN JP KH KR LA LK MM MN MO MY NP NZ PH PK SG TH TW VN".split(" ");

const inEmea = (country: string) => !AMERICAS.includes(country) && !ASIA_PACIFIC.includes(country);

const REGIONS: [names: string, includes: (country: string) => boolean][] = [
  ["latam|latin america|latinoamerica|america latina", (country) => LATIN_AMERICA.includes(country)],
  ["americas|the americas", (country) => AMERICAS.includes(country)],
  ["north america|norteamerica|america del norte", (country) => NORTH_AMERICA.includes(country)],
  ["south america|central america|sudamerica|centroamerica", (country) => LATIN_AMERICA.includes(country) && country !== "MX"],
  ["emea|middle east|africa", inEmea],
  ["europe|european union|eu|europa", (country) => EUROPE.includes(country)],
  ["apac|asia|asia pacific", (country) => ASIA_PACIFIC.includes(country)],
];

const AMBIGUOUS_MEXICAN = new Set(
  ("leon|merida|guadalajara|la paz|salamanca|durango|zamora|santa catarina|nogales|matamoros|hidalgo|escobedo|delicias|" +
    "altamira|jesus maria|san cristobal de las casas").split("|"),
);

const WORLDWIDE = /\b(?:worldwide|global|anywhere(?! in ))\b/;

type Meaning = string[] | ((country: string) => boolean);

const normalize = (text: string) => fold(text).replace(/\./g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

let phrases: Map<string, Meaning> | undefined;

function buildPhrases(): Map<string, Meaning> {
  const map = new Map<string, Meaning>();
  for (const [name, code] of allCountryNames()) map.set(normalize(name), [code]);
  for (const [codes, names] of Object.entries(EXTRA_PLACES)) {
    for (const name of names.split("|")) map.set(name, codes.split(","));
  }
  for (const [names, includes] of REGIONS) {
    for (const name of names.split("|")) map.set(name, includes);
  }
  return map;
}

function named(segment: string): Meaning[] {
  const map = (phrases ??= buildPhrases());
  const words: (string | null)[] = normalize(segment).split(" ");
  const found: Meaning[] = [];
  for (let size = 6; size > 0; size--) {
    for (let start = 0; start + size <= words.length; start++) {
      const part = words.slice(start, start + size);
      const meaning = part.includes(null) ? undefined : map.get(part.join(" "));
      if (!meaning) continue;
      found.push(meaning);
      words.fill(null, start, start + size);
    }
  }
  return found;
}

function coded(segment: string): string[][] {
  const found: string[][] = /(?<!\p{L})(?:U\.S\.(?:A\.)?|USA?)(?!\p{L})/u.test(segment) ? [["US"]] : [];
  for (const part of segment.split(",").slice(1)) {
    const code = /^\s*([A-Z]{2})(?![\p{L}.])/u.exec(part)?.[1];
    if (!code) continue;
    if (US_CODES.has(code)) found.push(["US", code]);
    else if (CANADIAN_CODES.has(code)) found.push(["CA"]);
  }
  return found;
}

function placeSegment(segment: string, country: string): Placement {
  const meanings = [...named(segment), ...coded(segment)];
  const mexican = mexicanPlaces(segment);
  const certain = mexican.filter(({ text, atEnd }) => !atEnd && !AMBIGUOUS_MEXICAN.has(text));
  if (certain.length || (!meanings.length && mexican.length)) {
    if (country === "MX") return "in";
    if (certain.length) meanings.push(["MX"]);
  }
  if (meanings.some((meaning) => (Array.isArray(meaning) ? meaning.includes(country) : meaning(country)))) return "in";
  return !meanings.length || WORLDWIDE.test(normalize(segment)) ? "unknown" : "out";
}

function taggedInTitle(title: string, country: string): Placement {
  const map = (phrases ??= buildPhrases());
  const tags = [...title.matchAll(/\(([^)]*)\)/g)].flatMap(([, tag]) => {
    const name = normalize(tag);
    const meaning = name === "us" || name === "usa" ? ["US"] : map.get(name);
    return Array.isArray(meaning) ? [meaning] : [];
  });
  if (!tags.length) return "unknown";
  return tags.some((codes) => codes.includes(country)) ? "in" : "out";
}

type Located = Pick<Job, "countries" | "location"> & Partial<Pick<Job, "title">>;

export function placement({ countries, location, title = "" }: Located, country: string): Placement {
  if (countries.length) return countries.includes(country) ? "in" : "out";
  const segments = location.split(/[;|]/).map((segment) => segment.trim()).filter(Boolean);
  if (segments.length > 1 && /(?:\.\.\.|…)$/.test(segments[segments.length - 1])) segments.pop();
  const found = segments.map((segment) => placeSegment(segment, country));
  if (found.includes("in")) return "in";
  return !found.length || found.includes("unknown") ? taggedInTitle(title, country) : "out";
}
