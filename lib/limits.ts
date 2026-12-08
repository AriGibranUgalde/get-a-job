import { createHmac, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { isIPv6 } from "node:net";
import { join } from "node:path";

export type Store = {
  incr(key: string, ttlSeconds: number, by?: number): Promise<number>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
};

type Entry = { value: string; expires: number | null };

function load(file: string): [string, Entry][] {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  try {
    return Object.entries(JSON.parse(text));
  } catch (error) {
    console.error(error);
    renameSync(file, `${file}.damaged`);
    return [];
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
    async incr(key, ttl, by = 1) {
      const entry = live(key);
      const next = Number(entry?.value ?? 0) + by;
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

const DAILY = { perfil: 10, busqueda: 20, traduccion: 3 };
const DAILY_TOTAL = { perfil: 14, busqueda: 22, traduccion: 3, terminos: 20 };
const ATTEMPTS = { own: 20, total: 28 };

type Scope = keyof typeof DAILY_TOTAL;
export type Refusal = "limit" | "site_limit";
type Counter = { key: string; limit: number; refusal: Refusal; kept?: boolean };

const JOOBLE_DAILY = 90;

const today = () => new Date().toISOString().slice(0, 10);

const counterKey = (name: string, who = "all") => `${name}:${today()}:${who}`;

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

const spent = async (store: Store, key: string, limit: number) => Number(await store.get(key)) >= limit;

async function within(name: string, limit: number, store?: Store): Promise<boolean> {
  try {
    const target = store ?? getStore();
    const key = counterKey(name);
    return !(await spent(target, key, limit)) && (await target.incr(key, 86_400)) <= limit;
  } catch (error) {
    console.error(error);
    return false;
  }
}

export const allowAi = (scope: Scope, store?: Store) => within(scope, DAILY_TOTAL[scope], store);

export const allowJooble = (country: string, store?: Store) => within(`jooble-${country}`, JOOBLE_DAILY, store);

async function giveBack(store: Store, counters: Counter[]) {
  for (const { key } of counters) if (Number(await store.get(key)) > 0) await store.incr(key, 86_400, -1);
}

export async function charge(scope: keyof typeof DAILY, ip: string, store?: Store): Promise<Refusal | (() => Promise<void>)> {
  const target = store ?? getStore();
  const who = createHmac("sha256", await secret(target)).update(network(ip)).digest("hex");
  const counters: Counter[] = [{ key: counterKey(scope, who), limit: DAILY[scope], refusal: "limit" }];
  if (scope === "perfil") counters.push({ key: counterKey("perfil-intentos", who), limit: ATTEMPTS.own, refusal: "limit", kept: true });
  if (scope !== "busqueda") counters.push({ key: counterKey(scope), limit: DAILY_TOTAL[scope], refusal: "site_limit" });
  if (scope === "perfil") counters.push({ key: counterKey("perfil-intentos"), limit: ATTEMPTS.total, refusal: "site_limit", kept: true });
  for (const { key, limit, refusal } of counters) if (await spent(target, key, limit)) return refusal;
  const taken: Counter[] = [];
  for (const counter of counters) {
    taken.push(counter);
    if ((await target.incr(counter.key, 86_400)) > counter.limit) {
      await giveBack(target, taken);
      return counter.refusal;
    }
  }
  return () => giveBack(target, taken.filter((counter) => !counter.kept));
}

export async function allow(scope: keyof typeof DAILY, ip: string, store?: Store): Promise<boolean> {
  try {
    return typeof (await charge(scope, ip, store)) === "function";
  } catch (error) {
    console.error(error);
    return false;
  }
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
}
