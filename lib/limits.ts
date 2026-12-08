import { createHmac, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { isIPv6 } from "node:net";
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

  const prune = () => {
    const before = entries.size;
    for (const stored of entries.keys()) if (!live(stored)) entries.delete(stored);
    return entries.size < before;
  };

  const write = () => {
    if (!file) return;
    writeFileSync(`${file}.tmp`, JSON.stringify(Object.fromEntries(entries)));
    renameSync(`${file}.tmp`, file);
  };

  const save = (key: string, value: string, expires: number | null) => {
    entries.set(key, { value, expires });
    prune();
    write();
  };

  const sweep = () => {
    try {
      if (prune()) write();
    } catch (error) {
      console.error(error);
    }
  };

  sweep();
  setInterval(sweep, 3_600_000).unref();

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
const DAILY_TOTAL = { perfil: 14, busqueda: 22, traduccion: 3, terminos: 20 };

type Scope = keyof typeof DAILY_TOTAL;

const JOOBLE_DAILY = 90;

const today = () => new Date().toISOString().slice(0, 10);

function network(ip: string): string {
  const address = ip.split("%")[0];
  if (!isIPv6(address)) return ip;
  const [head, tail] = new URL(`http://[${address}]`).hostname
    .slice(1, -1)
    .split("::")
    .map((part) => (part ? part.split(":") : []));
  const groups = tail ? [...head, ...Array(8 - head.length - tail.length).fill("0"), ...tail] : head;
  const mapped = groups.slice(0, 6).join(":") === "0:0:0:0:0:ffff";
  return (mapped ? groups.slice(6) : groups.slice(0, 4)).join(":");
}

async function within(name: string, limit: number, store?: Store): Promise<boolean> {
  try {
    return (await (store ?? getStore()).incr(`${name}:${today()}:all`, 86_400)) <= limit;
  } catch {
    return false;
  }
}

export const allowAi = (scope: Scope, store?: Store) => within(scope, DAILY_TOTAL[scope], store);

export const allowJooble = (country: string, store?: Store) => within(`jooble-${country}`, JOOBLE_DAILY, store);

export async function allow(scope: keyof typeof DAILY, ip: string, store?: Store): Promise<boolean> {
  try {
    const target = store ?? getStore();
    const who = createHmac("sha256", await secret(target)).update(network(ip)).digest("hex");
    if ((await target.incr(`${scope}:${today()}:${who}`, 86_400)) > DAILY[scope]) return false;
    return scope === "busqueda" || (await allowAi(scope, target));
  } catch {
    return false;
  }
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
}
