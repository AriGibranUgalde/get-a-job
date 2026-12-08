import type { Criteria, Job, Source } from "@/lib/types";

const MAX_ENTRIES = 600;
const MAX_CHARS = 60_000_000;
const FETCH_MS = 30_000;
const cache = new Map<string, { expires: number; size: number; data: unknown }>();
const pending = new Map<string, Promise<unknown>>();
const incomplete = new WeakSet<AbortSignal>();
let chars = 0;

export function clearCache() {
  cache.clear();
  pending.clear();
  chars = 0;
}

function within<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  const expired = new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
  return Promise.race([promise, expired]);
}

function drop(key: string) {
  chars -= cache.get(key)?.size ?? 0;
  cache.delete(key);
}

function store(key: string, json: string, ttlSeconds: number): unknown {
  const data: unknown = JSON.parse(json);
  drop(key);
  while (cache.size && (cache.size >= MAX_ENTRIES || chars + json.length > MAX_CHARS)) drop(cache.keys().next().value!);
  cache.set(key, { expires: Date.now() + ttlSeconds * 1000, size: json.length, data });
  chars += json.length;
  return data;
}

export async function cached(
  key: string,
  signal: AbortSignal,
  load: (timeout: AbortSignal) => Promise<unknown>,
  ttlSeconds = 3600,
): Promise<unknown> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.data;
  signal.throwIfAborted();
  let request = pending.get(key);
  if (!request) {
    const started: Promise<unknown> = load(AbortSignal.timeout(FETCH_MS))
      .then((data) => {
        const json = JSON.stringify(data);
        return pending.get(key) === started ? store(key, json, ttlSeconds) : JSON.parse(json);
      })
      .finally(() => {
        if (pending.get(key) === started) pending.delete(key);
      });
    pending.set(key, (request = started));
  }
  return within(request, signal);
}

export function cachedJson(
  url: string,
  signal: AbortSignal,
  ttlSeconds = 3600,
  parse: (data: unknown) => unknown = (data) => data,
): Promise<unknown> {
  const load = async (timeout: AbortSignal) => {
    const response = await fetch(url, { signal: timeout, cache: "no-store" });
    if (!response.ok) throw new Error(`${response.status} ${new URL(url).host}`);
    return parse(await response.json());
  };
  return cached(url, signal, load, ttlSeconds);
}

export async function gather<T, R>(
  items: T[],
  signal: AbortSignal,
  one: (item: T, bounded: AbortSignal) => Promise<R>,
  waitMs = 7000,
): Promise<R[]> {
  const bounded = AbortSignal.any([signal, AbortSignal.timeout(waitMs)]);
  const results = await Promise.allSettled(items.map((item) => one(item, bounded)));
  const answered = results.filter((result) => result.status === "fulfilled");
  if (!answered.length && results.length) throw (results[0] as PromiseRejectedResult).reason;
  const missed = results.some((result) => result.status === "rejected" && !String(result.reason?.message).startsWith("404 "));
  if (missed) incomplete.add(signal);
  return answered.map((result) => result.value);
}

export async function runSources(sources: Source[], criteria: Criteria, timeoutMs = 8000) {
  const signals = sources.map(() => AbortSignal.timeout(timeoutMs));
  const results = await Promise.allSettled(sources.map((source, index) => within(source.search(criteria, signals[index]), signals[index])));
  const jobs: Job[] = [];
  const failed: string[] = [];
  const partial: string[] = [];
  results.forEach((result, index) => {
    if (result.status === "rejected") return failed.push(sources[index].name);
    jobs.push(...result.value);
    if (incomplete.has(signals[index])) partial.push(sources[index].name);
  });
  return { jobs, failed, partial };
}
