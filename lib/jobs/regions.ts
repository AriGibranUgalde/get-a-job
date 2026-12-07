import { countryCode, fold } from "@/lib/jobs/normalize";

export const MEXICAN_STATES: [names: string, abbreviations: string, cities: string][] = [
  ["aguascalientes", "ags", "jesus maria"],
  ["baja california", "bc", "tijuana|mexicali|ensenada|tecate|rosarito"],
  ["baja california sur", "bcs", "la paz|los cabos|cabo san lucas|san jose del cabo"],
  ["campeche", "", "ciudad del carmen=cd del carmen"],
  ["chiapas", "chis", "tuxtla gutierrez=tuxtla|tapachula|san cristobal de las casas"],
  ["chihuahua", "chih", "ciudad juarez=cd juarez|delicias"],
  ["ciudad de mexico|mexico city|cdmx|distrito federal", "df|d f", "polanco|coyoacan|iztapalapa|azcapotzalco|tlalpan|miguel hidalgo"],
  ["coahuila", "coah", "saltillo|torreon|monclova|piedras negras|ramos arizpe|ciudad acuna=cd acuna"],
  ["colima", "", "manzanillo"],
  ["durango", "dgo", "gomez palacio"],
  ["guanajuato", "gto", "leon|irapuato|celaya|salamanca|silao|san miguel de allende"],
  ["guerrero", "gro", "acapulco|chilpancingo|zihuatanejo"],
  ["hidalgo", "hgo", "pachuca|tulancingo|tizayuca"],
  ["jalisco", "jal", "guadalajara|zapopan|tlaquepaque|tonala|tlajomulco|puerto vallarta|el salto"],
  [
    "estado de mexico|state of mexico|mexico state|edomex|edo mex|edo de mexico",
    "edo de mex",
    "toluca|naucalpan|tlalnepantla|ecatepec|nezahualcoyotl|cuautitlan|atizapan|huixquilucan|metepec|lerma|texcoco|tultitlan",
  ],
  ["michoacan", "mich", "morelia|uruapan|zamora|lazaro cardenas"],
  ["morelos", "", "cuernavaca|jiutepec|cuautla"],
  ["nayarit", "nay", "tepic|nuevo vallarta"],
  ["nuevo leon", "nl|n l", "monterrey|san pedro garza garcia|apodaca|san nicolas de los garza|santa catarina|escobedo"],
  ["oaxaca", "oax", "salina cruz|huatulco|puerto escondido"],
  ["puebla", "pue", "tehuacan|cholula"],
  ["queretaro", "qro", "san juan del rio|el marques|corregidora"],
  ["quintana roo", "qroo|q roo", "cancun|playa del carmen|chetumal|tulum|cozumel"],
  ["san luis potosi", "slp", "soledad de graciano sanchez|ciudad valles=cd valles"],
  ["sinaloa", "", "culiacan|mazatlan|los mochis|guasave"],
  ["sonora", "", "hermosillo|ciudad obregon=cd obregon|nogales|guaymas|navojoa"],
  ["tabasco", "", "villahermosa"],
  ["tamaulipas", "tamps", "reynosa|matamoros|nuevo laredo|tampico|ciudad victoria=cd victoria|ciudad madero=cd madero|altamira"],
  ["tlaxcala", "tlax", "apizaco"],
  ["veracruz", "", "xalapa=jalapa|coatzacoalcos|poza rica|orizaba|boca del rio|minatitlan"],
  ["yucatan", "yuc", "merida"],
  ["zacatecas", "zac", "fresnillo"],
];

type Place = { state: number; city: string | null };
type Phrase = Place & { text: string; atEnd: boolean };

const PHRASES: Phrase[] = MEXICAN_STATES.flatMap(([names, abbreviations, cities], state) => {
  const phrases = (list: string, atEnd: boolean) =>
    list.split("|").filter(Boolean).map((text) => ({ text, state, city: null, atEnd }));
  const towns = cities.split("|").flatMap((aliases) => {
    const forms = aliases.split("=");
    return forms.map((text) => ({ text, state, city: forms[0], atEnd: false }));
  });
  return [...phrases(names, false), ...phrases(abbreviations, true), ...towns];
}).sort((a, b) => b.text.length - a.text.length);

export function mexicanPlaces(text: string): Phrase[] {
  return text.split(/[,;/|()]| - /).flatMap((segment) => {
    let rest = ` ${fold(segment).replace(/\./g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
    return PHRASES.filter(({ text: phrase, atEnd }) => {
      const padded = ` ${phrase} `;
      if (atEnd ? !rest.endsWith(padded) : !rest.includes(padded)) return false;
      rest = rest.replaceAll(padded, " # ");
      return true;
    });
  });
}

const BROAD = ["latam", "latin america", "latinoamerica", "america latina", "americas", "north america", "worldwide", "anywhere", "global"];

const namesPlace = (location: string) =>
  location.split(/[,;/|]/).some((part) => part.trim() && countryCode(part) === null && !BROAD.includes(fold(part)));

const mentions = (location: string, part: string) =>
  part.length > 2 ? location.includes(part) : location.split(/[^\p{L}\p{N}]+/u).includes(part);

export function matchesRegion(location: string, region: string, country: string): boolean {
  const parts = region.split(/[,;]/).map(fold).filter((part) => part && countryCode(part) === null);
  if (!parts.length || !namesPlace(location)) return true;
  const mexican = country === "MX" || !country;
  const found: Place[] = mexican ? mexicanPlaces(location) : [];
  return parts.some((part) => {
    const wanted = mexican ? mexicanPlaces(part) : [];
    if (!wanted.length) return mentions(fold(location), part);
    return wanted.some(({ state, city }) => {
      const inState = found.filter((place) => place.state === state);
      const towns = inState.filter((place) => place.city);
      return city && towns.length ? towns.some((place) => place.city === city) : inState.length > 0;
    });
  });
}
