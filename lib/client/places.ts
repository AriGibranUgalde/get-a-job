import { fold } from "@/lib/jobs/normalize";
import { MEXICAN_STATES } from "@/lib/jobs/regions";

export type Option = { value: string; label: string; terms: string[] };

const ACCENTED = Object.fromEntries(
  "Acuña Atizapán Cancún Cárdenas Coyoacán Cristóbal Cuautitlán Culiacán García Gómez Gutiérrez Jesús José Juárez Lázaro León María Marqués Mazatlán Mérida México Michoacán Minatitlán Nezahualcóyotl Nicolás Obregón Potosí Querétaro Río Sánchez Tehuacán Tonalá Torreón Tultitlán Yucatán"
    .split(" ")
    .map((word) => [fold(word), word]),
);

const MINOR = ["de", "del", "las", "los"];

const title = (place: string) =>
  place
    .split(" ")
    .map((word, index) => ACCENTED[word] ?? (index && MINOR.includes(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");

const plain = (text: string) => fold(text).replace(/\./g, "");

const option = (aliases: string[]): Option => {
  const value = title(aliases[0]);
  return { value, label: value, terms: aliases.map(plain) };
};

const states = MEXICAN_STATES.map(([names, abbreviations]) => option([...names.split("|"), ...abbreviations.split("|").filter(Boolean)]));
const cities = MEXICAN_STATES.flatMap(([, , list]) => list.split("|").map((aliases) => option(aliases.split("="))));
const MEXICO = [...states, ...cities];

export const regionOptions = (country: string): Option[] => (country === "MX" ? MEXICO : []);

export function suggest(options: Option[], query: string): Option[] {
  const wanted = plain(query);
  if (!wanted) return options;
  const rank = ({ terms }: Option) =>
    terms.includes(wanted) ? 0 : terms.some((term) => term.startsWith(wanted)) ? 1 : terms.some((term) => term.includes(wanted)) ? 2 : 3;
  return options
    .map((found) => ({ found, order: rank(found) }))
    .filter(({ order }) => order < 3)
    .sort((a, b) => a.order - b.order)
    .map(({ found }) => found);
}
