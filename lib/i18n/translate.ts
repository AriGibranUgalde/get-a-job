import { createHash } from "node:crypto";
import { z } from "zod";
import { chatJson } from "@/lib/ai/groq";
import { catalogs, isBundled, isLanguage, validTranslation, type Messages, type Translation } from "@/lib/i18n";
import { allow, getStore } from "@/lib/limits";

const BLOCK = 30;
const KEEP_SECONDS = 90 * 86_400;
const VERSION = createHash("sha256").update(JSON.stringify(catalogs.en)).digest("hex").slice(0, 16);
const ENGLISH: Translation = { messages: catalogs.en, code: "en", machine: false };
const pending = new Map<string, Promise<Translation>>();

const system = (code: string) =>
  [
    `Translate every value of the JSON object given by the user from English into the language with ISO 639-1 code ${code}.`,
    "The values are the interface and privacy texts of a job search website. Use short, natural wording and keep the exact meaning.",
    "Keep every key unchanged. Keep placeholders such as {n} exactly as written.",
    "Do not translate product or company names such as GET A JOB, Groq, Jooble, Himalayas, Get on Board, Jobicy, Greenhouse, Lever, Ashby or LinkedIn.",
  ].join("\n");

function parse(text: string | null): unknown {
  try {
    return JSON.parse(text ?? "null");
  } catch {
    return null;
  }
}

async function translate(code: string, ip: string, mayTranslate: boolean): Promise<Translation> {
  const entries = Object.entries(catalogs.en);
  const messages: Messages = {};
  let charged = false;
  try {
    const store = getStore();
    for (let start = 0; start < entries.length; start += BLOCK) {
      const base = Object.fromEntries(entries.slice(start, start + BLOCK));
      const key = `i18n:${code}:${VERSION}:${start}`;
      let block = parse(await store.get(key));
      if (!validTranslation(base, block)) {
        if (!charged && !(mayTranslate && (await allow("traduccion", ip, store)))) return ENGLISH;
        charged = true;
        block = await chatJson({
          name: "translation",
          schema: z.object(Object.fromEntries(Object.keys(base).map((name) => [name, z.string()]))),
          system: system(code),
          user: JSON.stringify(base),
          maxTokens: 5000,
        });
        if (!validTranslation(base, block)) return ENGLISH;
        await store.set(key, JSON.stringify(block), KEEP_SECONDS);
      }
      Object.assign(messages, block);
    }
  } catch {
    return ENGLISH;
  }
  return { messages, code, machine: true };
}

export async function getMessages(code: string, ip: string, mayTranslate = true): Promise<Translation> {
  if (isBundled(code)) return { messages: catalogs[code], code, machine: false };
  if (!isLanguage(code)) return ENGLISH;
  if (!mayTranslate) return translate(code, ip, false);
  const running = pending.get(code) ?? translate(code, ip, true).finally(() => pending.delete(code));
  pending.set(code, running);
  return running;
}
