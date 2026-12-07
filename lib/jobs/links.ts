import { stripGender } from "@/lib/jobs/match";
import { fold } from "@/lib/jobs/normalize";
import type { Criteria, WorkMode } from "@/lib/types";

const LINKEDIN_MODE: Record<WorkMode, string> = { onsite: "1", remote: "2", hybrid: "3" };

const COMPUTRABAJO = new Set("AR BO CL CO CR CU DO EC GT HN MX NI PA PE PR PY SV UY VE".split(" "));

const INDEED = new Set(
  "AE AR AT AU BE BH BR CA CH CL CN CO CR CZ DE DK EC EG ES FI FR GB GR HK HU ID IE IL IN IT JP KR KW LU MA MX MY NG NL NO NZ OM PA PE PH PK PL PT QA RO SA SE SG TH TR TW UA US UY VE VN ZA".split(" "),
);

const INDEED_HOST: Record<string, string> = { "": "www", US: "www", GB: "uk", MY: "malaysia" };

const slug = (text: string) =>
  /[+#]/.test(text) ? "" : fold(stripGender(text)).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function externalLinks({ terms, profile, modes, country, region }: Criteria) {
  const term = terms[0] ?? profile.title;
  const countryName = country ? new Intl.DisplayNames(["en"], { type: "region" }).of(country) : "";
  const linkedin = new URLSearchParams({ keywords: term });
  const location = [region, countryName].filter(Boolean).join(", ");
  if (location) linkedin.set("location", location);
  if (modes.length) linkedin.set("f_WT", modes.map((mode) => LINKEDIN_MODE[mode]).join(","));
  const links = [
    { name: "LinkedIn", url: `https://www.linkedin.com/jobs/search/?${linkedin}` },
    { name: "Workana", url: "https://www.workana.com/jobs" },
  ];
  const role = slug(term);
  const place = slug(region);
  if (country === "MX") {
    links.push({ name: "OCC Mundial", url: `https://www.occ.com.mx/${role && `empleos/de-${role}/`}` });
  }
  if (COMPUTRABAJO.has(country)) {
    const path = role && `trabajo-de-${role}${place && `-en-${place}`}`;
    links.push({ name: "Computrabajo", url: `https://${country.toLowerCase()}.computrabajo.com/${path}` });
  }
  if (!country || INDEED.has(country)) {
    links.push({ name: "Indeed", url: `https://${INDEED_HOST[country] ?? country.toLowerCase()}.indeed.com/` });
  }
  if (country === "MX") {
    links.push(
      { name: "Portal del Empleo", url: "https://www.empleo.gob.mx/" },
      { name: "Bumeran", url: "https://www.bumeran.com.mx/empleos.html" },
      { name: "Talenteca", url: "https://www.talenteca.com/" },
    );
  }
  return links;
}
