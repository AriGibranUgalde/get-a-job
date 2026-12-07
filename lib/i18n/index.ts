import en from "@/messages/en.json";
import es from "@/messages/es.json";

export type Messages = Record<string, string>;
export type MessageKey = keyof typeof es;

export const catalogs = { es, en } satisfies Record<string, Record<MessageKey, string>>;
export type Locale = keyof typeof catalogs;

export const format = (messages: Messages, key: string, vars: Record<string, string | number> = {}): string =>
  (messages[key] ?? key).replace(/\{(\w+)\}/g, (match, name: string) => String(vars[name] ?? match));

export function pickLocale(preferred: readonly string[]): Locale {
  const codes = preferred.map((tag) => tag.split("-")[0].toLowerCase());
  return codes.find((code): code is Locale => Object.hasOwn(catalogs, code)) ?? "en";
}
