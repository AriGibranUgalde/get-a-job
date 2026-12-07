import de from "@/messages/de.json";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import fr from "@/messages/fr.json";
import it from "@/messages/it.json";
import pt from "@/messages/pt.json";

export type Messages = Record<string, string>;
export type MessageKey = keyof typeof es;
export type Translation = { messages: Messages; code: string; machine: boolean };

export const catalogs = { es, en, pt, fr, de, it } satisfies Record<string, Record<MessageKey, string>>;

export const isBundled = (code: string): code is keyof typeof catalogs => Object.hasOwn(catalogs, code);

export const LANGUAGES = (
  "aa ab ae af ak am an ar as av ay az ba be bg bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu " +
  "fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km " +
  "kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om " +
  "or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr " +
  "ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu"
).split(" ");

const KNOWN = new Set(LANGUAGES);
const RIGHT_TO_LEFT = new Set(["ar", "dv", "fa", "he", "ks", "ps", "sd", "ug", "ur", "yi"]);

export const isLanguage = (code: string) => KNOWN.has(code);

export const pickLanguage = (preferred: readonly string[]): string =>
  preferred.map((tag) => tag.split("-")[0].toLowerCase()).find(isLanguage) ?? "en";

export const direction = (code: string): "ltr" | "rtl" => (RIGHT_TO_LEFT.has(code) ? "rtl" : "ltr");

const variables = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();

export function validTranslation(base: Messages, candidate: unknown): candidate is Messages {
  if (!candidate || typeof candidate !== "object" || Object.keys(candidate).length !== Object.keys(base).length) return false;
  return Object.entries(base).every(([key, text]) => {
    const other = (candidate as Record<string, unknown>)[key];
    return typeof other === "string" && other.trim() !== "" && variables(other) === variables(text);
  });
}

export const format = (messages: Messages, key: string, vars: Record<string, string | number> = {}): string =>
  (messages[key] ?? key).replace(/\{(\w+)\}/g, (match, name: string) => String(vars[name] ?? match));
