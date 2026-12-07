import { createHmac, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type Store = {
  incr(key: string, ttlSeconds: number): Promise<number>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
};

type Entry = { value: string; expires: number | null };

function load(file: string): [string, Entry][] {
  try {
    return Object.entries(JSON.parse(readFileSync(file, "utf8")));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export function createStore(dir?: string): Store {
  const file = dir ? join(dir, "store.json") : null;
  if (dir) mkdirSync(dir, { recursive: true });
  const entries = new Map<string, Entry>(file ? load(file) : []);

  const live = (key: string) => {
    const entry = entries.get(key);
    return entry && (entry.expires === null || entry.expires > Date.now()) ? entry : null;
  };

  const save = (key: string, value: string, expires: number | null) => {
    entries.set(key, { value, expires });
    if (!file) return;
    for (const stored of entries.keys()) if (!live(stored)) entries.delete(stored);
    writeFileSync(`${file}.tmp`, JSON.stringify(Object.fromEntries(entries)));
    renameSync(`${file}.tmp`, file);
  };

  const expiry = (ttl?: number) => (ttl === undefined ? null : Date.now() + ttl * 1000);

  return {
    async incr(key, ttl) {
      const entry = live(key);
      const next = Number(entry?.value ?? 0) + 1;
      save(key, String(next), entry ? entry.expires : expiry(ttl));
      return next;
    },
    async get(key) {
      return live(key)?.value ?? null;
    },
    async set(key, value, ttl) {
      save(key, value, expiry(ttl));
    },
  };
}

let shared: Store | undefined;

export function getStore(): Store {
  return (shared ??= createStore(process.env.DATA_DIR || undefined));
}

async function secret(store: Store): Promise<string> {
  const stored = await store.get("secret");
  if (stored) return stored;
  const created = randomBytes(32).toString("hex");
  await store.set("secret", created);
  return created;
}

const DAILY = { perfil: 5, busqueda: 20, traduccion: 3 };

export async function allow(scope: keyof typeof DAILY, ip: string, store?: Store): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  try {
    const target = store ?? getStore();
    const who = createHmac("sha256", await secret(target)).update(ip).digest("hex");
    return (await target.incr(`${scope}:${day}:${who}`, 86_400)) <= DAILY[scope];
  } catch {
    return false;
  }
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
}
