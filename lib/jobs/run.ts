import type { Criteria, Job, Source } from "@/lib/types";

const MAX_ENTRIES = 200;
const cache = new Map<string, { expires: number; data: unknown }>();

export const clearCache = () => cache.clear();

export async function cachedJson(url: string, signal: AbortSignal, ttlSeconds = 3600): Promise<unknown> {
  const hit = cache.get(url);
  if (hit && hit.expires > Date.now()) return hit.data;
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok) throw new Error(`${response.status} ${new URL(url).host}`);
  const data = await response.json();
  cache.delete(url);
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
  cache.set(url, { expires: Date.now() + ttlSeconds * 1000, data });
  return data;
}

export async function runSources(sources: Source[], criteria: Criteria, timeoutMs = 8000) {
  const results = await Promise.allSettled(
    sources.map((source) => {
      const signal = AbortSignal.timeout(timeoutMs);
      const expired = new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
      return Promise.race([source.search(criteria, signal), expired]);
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
