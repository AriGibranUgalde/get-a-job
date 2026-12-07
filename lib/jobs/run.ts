import type { Criteria, Job, Source } from "@/lib/types";

const MAX_ENTRIES = 200;
const MAX_CHARS = 60_000_000;
const FETCH_MS = 30_000;
const cache = new Map<string, { expires: number; size: number; data: unknown }>();
const pending = new Map<string, Promise<unknown>>();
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

function drop(url: string) {
  chars -= cache.get(url)?.size ?? 0;
  cache.delete(url);
}

function store(url: string, json: string, ttlSeconds: number): unknown {
  const data: unknown = JSON.parse(json);
  drop(url);
  while (cache.size && (cache.size >= MAX_ENTRIES || chars + json.length > MAX_CHARS)) drop(cache.keys().next().value!);
  cache.set(url, { expires: Date.now() + ttlSeconds * 1000, size: json.length, data });
  chars += json.length;
  return data;
}

async function download(url: string, parse: (data: unknown) => unknown): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_MS), cache: "no-store" });
  if (!response.ok) throw new Error(`${response.status} ${new URL(url).host}`);
  return JSON.stringify(parse(await response.json()));
}

export async function cachedJson(
  url: string,
  signal: AbortSignal,
  ttlSeconds = 3600,
  parse: (data: unknown) => unknown = (data) => data,
): Promise<unknown> {
  const hit = cache.get(url);
  if (hit && hit.expires > Date.now()) return hit.data;
  signal.throwIfAborted();
  let request = pending.get(url);
  if (!request) {
    const started: Promise<unknown> = download(url, parse)
      .then((json) => (pending.get(url) === started ? store(url, json, ttlSeconds) : JSON.parse(json)))
      .finally(() => {
        if (pending.get(url) === started) pending.delete(url);
      });
    pending.set(url, (request = started));
  }
  return within(request, signal);
}

export async function runSources(sources: Source[], criteria: Criteria, timeoutMs = 8000) {
  const results = await Promise.allSettled(
    sources.map((source) => {
      const signal = AbortSignal.timeout(timeoutMs);
      return within(source.search(criteria, signal), signal);
    }),
  );
  const jobs: Job[] = [];
  const failed: string[] = [];
  results.forEach((result, index) => {
    if (result.status === "fulfilled") jobs.push(...result.value);
    else failed.push(sources[index].name);
  });
  return { jobs, failed };
}
