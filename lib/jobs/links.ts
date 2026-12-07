import { stripGender } from "@/lib/jobs/match";
import { fold } from "@/lib/jobs/normalize";
import { MEXICAN_STATES, mexicanPlaces } from "@/lib/jobs/regions";
import type { Criteria, WorkMode } from "@/lib/types";

const LINKEDIN_MODE: Record<WorkMode, string> = { onsite: "1", remote: "2", hybrid: "3" };

const COMPUTRABAJO = new Set("AR BO CL CO CR CU DO EC GT HN MX NI PA PE PR PY SV UY VE".split(" "));

const INDEED = new Set(
  "AE AR AT AU BE BH BR CA CH CL CN CO CR CZ DE DK EC EG ES FI FR GB GR HK HU ID IE IL IN IT JP KR KW LU MA MX MY NG NL NO NZ OM PA PE PH PK PL PT QA RO SA SE SG TH TR TW UA US UY VE VN ZA".split(" "),
);

const INDEED_HOST: Record<string, string> = { "": "www", US: "www", GB: "uk", MY: "malaysia" };

const ADZUNA: Record<string, string> = { ES: "adzuna.es", GB: "adzuna.co.uk", MX: "adzuna.com.mx" };

const slug = (text: string) =>
  /[+#]/.test(text) ? "" : fold(stripGender(text)).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function placeSlug(region: string, country: string) {
  if (country !== "MX") return slug(region.split(/[,;]/)[0]);
  const found = mexicanPlaces(region)[0];
  return found ? slug(MEXICAN_STATES[found.state][0].split("|")[0]) : "";
}

function search(base: string, entries: Record<string, string>) {
  return `${base}?${new URLSearchParams(Object.entries(entries).filter(([, value]) => value))}`;
}

export function externalLinks({ terms, profile, modes, country, region }: Criteria) {
  const term = stripGender(terms[0] ?? profile.title);
  const role = slug(term);
  const place = placeSlug(region, country);
  const countryName = country ? new Intl.DisplayNames(["en"], { type: "region" }).of(country) : "";
  const mexico = country === "MX";
  const links: { name: string; url: string }[] = [];
  const add = (name: string, url: string) => links.push({ name, url });

  if (mexico) {
    const path = role && `empleos/de-${role}/${place && `en-${place}/`}`;
    add("OCC Mundial", `https://www.occ.com.mx/${path}`);
  }
  if (COMPUTRABAJO.has(country)) {
    const path = role && `trabajo-de-${role}${place && `-en-${place}`}`;
    add("Computrabajo", `https://${country.toLowerCase()}.computrabajo.com/${path}`);
  }
  if (!country || INDEED.has(country)) {
    const home = `https://${INDEED_HOST[country] ?? country.toLowerCase()}.indeed.com/`;
    add("Indeed", mexico ? search(`${home}jobs`, { q: term, l: region }) : home);
  }
  add(
    "LinkedIn",
    search("https://www.linkedin.com/jobs/search/", {
      keywords: term,
      location: [region, countryName].filter(Boolean).join(", "),
      f_WT: modes.map((mode) => LINKEDIN_MODE[mode]).join(","),
    }),
  );
  if (ADZUNA[country]) add("Adzuna", search(`https://www.${ADZUNA[country]}/search`, { q: term, w: region }));
  if (mexico) {
    add("Talent.com", search("https://mx.talent.com/jobs", { k: term, l: region }));
    add("Talenteca", search("https://www.talenteca.com/empleos", { q: term }));
  }
  add("Workana", search("https://www.workana.com/jobs", { query: term }));
  if (mexico) {
    add("Bumeran", `https://www.bumeran.com.mx/${role ? `empleos-busqueda-${role}` : "empleos"}.html`);
    add("Portal del Empleo", "https://www.empleo.gob.mx/");
  }
  return links;
}
