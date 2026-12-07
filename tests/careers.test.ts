import { describe, expect, it } from "vitest";
import { externalLinks } from "@/lib/jobs/links";
import { rankLocally } from "@/lib/jobs/match";
import type { Criteria, Job, Profile } from "@/lib/types";

const criteria = (profile: Partial<Profile>, over: Partial<Criteria> = {}): Criteria => ({
  profile: { title: "", relatedTitles: [], yearsExperience: 3, skills: [], languages: [], country: "MX", ...profile },
  modes: [], country: "", region: "", locale: "es", terms: [], ...over,
});

const matched = (profile: Partial<Profile>, titles: string[], description = "") => {
  const jobs: Job[] = titles.map((title, index) => ({
    id: String(index), source: "s", title, company: "Acme", url: "https://a.com", location: "", countries: [],
    mode: null, minYears: null, publishedAt: null, description,
  }));
  return rankLocally(jobs, criteria(profile)).map((job) => job.title).sort();
};

const only = (profile: Partial<Profile>, related: string[], unrelated: string[]) =>
  expect(matched(profile, [...related, ...unrelated])).toEqual([...related].sort());

describe("matching across professions", () => {
  it("matches law titles in any gender and number", () => {
    only(
      { title: "Abogada" },
      ["Abogado(a) laboral", "Abogados Jr.", "Abogado/a", "Abogad@ corporativo"],
      ["Contador", "Abogacía digital no"],
    );
    only({ title: "Advogado" }, ["Advogada trabalhista", "Advogados"], ["Vendedor"]);
    only({ title: "Lawyer" }, ["Lawyers wanted"], ["Law enforcement officer"]);
  });
  it("matches nursing titles", () => {
    only({ title: "Enfermera general" }, ["Enfermero(a)", "Auxiliar de enfermería"], ["Médico general", "Auxiliar general"]);
    only({ title: "Registered Nurse" }, ["Nurses - night shift"], ["Cashier"]);
  });
  it("matches accounting titles without matching on public", () => {
    only(
      { title: "Contador Público" },
      ["Contadora", "Contadores", "Contador(a) General"],
      ["Relaciones Públicas", "Abogado"],
    );
  });
  it("keeps the trade, not the word technician", () => {
    only(
      { title: "Técnico electricista", relatedTitles: ["Electrician"] },
      ["Electricista industrial", "Electricians", "Técnico/a Electricista"],
      ["Técnico en refrigeración", "HVAC Technician"],
    );
    only({ title: "Técnico" }, ["Técnica de laboratorio"], ["Chofer"]);
    only({ title: "Ingeniero civil" }, ["Ingeniera Civil de obra"], ["Ingeniero de software"]);
  });
  it("ignores degree and level words for graduates", () => {
    only(
      { title: "Licenciada en Derecho", relatedTitles: ["Pasante de Derecho"] },
      ["Auxiliar de derecho fiscal"],
      ["Licenciado en Mercadotecnia", "Licenciatura trunca: cajero", "Pasante de contabilidad"],
    );
  });
  it("matches short titles and skills", () => {
    only({ title: "Analista de RH" }, ["Generalista RH"], ["Analista de datos"]);
    expect(matched({ skills: ["IT"] }, ["Support"], "We love it here")).toEqual([]);
    expect(matched({ skills: ["IT"] }, ["Support"], "IT support")).toEqual(["Support"]);
    expect(matched({ skills: ["R"] }, ["Auxiliar"], "Acme S. de R.L.")).toEqual([]);
  });
  it("matches skills in plural and with gender markers", () => {
    expect(matched({ skills: ["Auditoría fiscal"] }, ["Auxiliar"], "Apoyo en auditorías fiscales")).toEqual(["Auxiliar"]);
    expect(matched({ skills: ["C++"] }, ["Auxiliar"], "Programas en C.")).toEqual([]);
    expect(matched({ skills: ["Node.js"] }, ["Auxiliar"], "Uso de Node.js.")).toEqual(["Auxiliar"]);
  });
});

const names = (over: Partial<Criteria>) => externalLinks(criteria({ title: "Abogado(a) laboral" }, over)).map((link) => link.name);
const url = (name: string, over: Partial<Criteria>, title = "Abogado(a) laboral") =>
  externalLinks(criteria({ title }, over)).find((link) => link.name === name)?.url;

describe("links by country", () => {
  const mx = { country: "MX", region: "Nuevo León" };

  it("offers the Mexican job sites, most useful first", () => {
    expect(names({ country: "MX" })).toEqual([
      "OCC Mundial", "Computrabajo", "Indeed", "LinkedIn", "Adzuna", "Talent.com", "Talenteca", "Workana", "Bumeran", "Portal del Empleo",
    ]);
  });
  it("opens each site already searching", () => {
    expect(url("OCC Mundial", mx)).toBe("https://www.occ.com.mx/empleos/de-abogado-laboral/en-nuevo-leon/");
    expect(url("Computrabajo", mx)).toBe("https://mx.computrabajo.com/trabajo-de-abogado-laboral-en-nuevo-leon");
    expect(url("Indeed", mx)).toBe("https://mx.indeed.com/jobs?q=Abogado+laboral&l=Nuevo+Le%C3%B3n");
    expect(url("Adzuna", mx)).toBe("https://www.adzuna.com.mx/search?q=Abogado+laboral&w=Nuevo+Le%C3%B3n");
    expect(url("Talent.com", mx)).toBe("https://mx.talent.com/jobs?k=Abogado+laboral&l=Nuevo+Le%C3%B3n");
    expect(url("Talenteca", mx)).toBe("https://www.talenteca.com/empleos?q=Abogado+laboral");
    expect(url("Workana", mx)).toBe("https://www.workana.com/jobs?query=Abogado+laboral");
    expect(url("Bumeran", mx)).toBe("https://www.bumeran.com.mx/empleos-busqueda-abogado-laboral.html");
    expect(url("Portal del Empleo", mx)).toBe("https://www.empleo.gob.mx/");
    expect(url("Indeed", { country: "MX" })).toBe("https://mx.indeed.com/jobs?q=Abogado+laboral");
    expect(url("OCC Mundial", { country: "MX" })).toBe("https://www.occ.com.mx/empleos/de-abogado-laboral/");
  });
  it("names the Mexican state in addresses built from words", () => {
    const computrabajo = (region: string) => url("Computrabajo", { country: "MX", region }, "Contador");
    expect(computrabajo("CDMX")).toBe("https://mx.computrabajo.com/trabajo-de-contador-en-ciudad-de-mexico");
    expect(computrabajo("Guadalajara, Jalisco")).toBe("https://mx.computrabajo.com/trabajo-de-contador-en-jalisco");
    expect(computrabajo("Edomex")).toBe("https://mx.computrabajo.com/trabajo-de-contador-en-estado-de-mexico");
    expect(computrabajo("Bajío")).toBe("https://mx.computrabajo.com/trabajo-de-contador");
  });
  it("uses the country domain where there is one", () => {
    expect(names({ country: "CO" })).toEqual(["Computrabajo", "Indeed", "LinkedIn", "Workana"]);
    expect(names({ country: "GT" })).toEqual(["Computrabajo", "LinkedIn", "Workana"]);
    expect(names({ country: "JP" })).toEqual(["Indeed", "LinkedIn", "Workana"]);
    expect(names({ country: "GB" })).toEqual(["Indeed", "LinkedIn", "Adzuna", "Workana"]);
    expect(names({ country: "" })).toEqual(["Indeed", "LinkedIn", "Workana"]);
    expect(url("Computrabajo", { country: "CO", region: "Antioquia, Colombia" }, "Abogado")).toBe("https://co.computrabajo.com/trabajo-de-abogado-en-antioquia");
    expect(url("Adzuna", { country: "GB" }, "Nurse")).toBe("https://www.adzuna.co.uk/search?q=Nurse");
    expect(url("Adzuna", { country: "ES" }, "Enfermera")).toBe("https://www.adzuna.es/search?q=Enfermera");
    expect(url("Indeed", { country: "GB" })).toBe("https://uk.indeed.com/");
    expect(url("Indeed", { country: "US" })).toBe("https://www.indeed.com/");
    expect(url("Indeed", { country: "MY" })).toBe("https://malaysia.indeed.com/");
  });
  it("links to the site itself when the title cannot go in the address", () => {
    expect(url("Computrabajo", { country: "MX" }, "C++")).toBe("https://mx.computrabajo.com/");
    expect(url("OCC Mundial", { country: "MX" }, "看護師")).toBe("https://www.occ.com.mx/");
    expect(url("Bumeran", { country: "MX" }, "C#")).toBe("https://www.bumeran.com.mx/empleos.html");
    expect(url("Indeed", { country: "MX" }, "C++")).toBe("https://mx.indeed.com/jobs?q=C%2B%2B");
  });
});
