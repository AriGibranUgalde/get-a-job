import { CvReadError, extractPdfText, prepareCvText, validateCvFile, type CvError } from "@/lib/cv/pdf";
import type { SearchRequest } from "@/lib/client/profile";
import { nextReset } from "@/lib/client/reset";
import type { Profile, SearchResponse } from "@/lib/types";

export type SearchError = "invalid" | "limit" | "failed";
export type ProfileError = CvError | SearchError | "ai_unavailable" | "site_limit";

const STATUS: Record<number, "invalid" | "limit" | "ai_unavailable"> = { 400: "invalid", 429: "limit", 503: "ai_unavailable" };

async function post(url: string, body: unknown) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
    if (response.ok) return { data: await response.json() };
    if (response.status === 429 && (await response.json().catch(() => null))?.error === "site_limit") {
      return { error: "site_limit" as const };
    }
    return { error: STATUS[response.status] ?? ("failed" as const) };
  } catch {
    return { error: "failed" as const };
  }
}

export async function analyzeCv(file: File, extract = extractPdfText): Promise<{ profile: Profile } | { error: ProfileError }> {
  const invalid = validateCvFile(file);
  if (invalid) return { error: invalid };
  let raw: string;
  try {
    raw = await extract(file);
  } catch (error) {
    return { error: error instanceof CvReadError ? error.code : "unreadable" };
  }
  const prepared = prepareCvText(raw);
  if ("error" in prepared) return prepared;
  const result = await post("/api/perfil", { text: prepared.text });
  if (result.error) return { error: result.error };
  return result.data?.profile ? { profile: result.data.profile } : { error: "failed" };
}

const PARTIAL_LIFE = 10 * 60_000;

function stored(key: string): SearchResponse | null {
  try {
    const { expires, ...response } = JSON.parse(sessionStorage.getItem(key) ?? "null") ?? {};
    return response.jobs && !(expires <= Date.now()) ? (response as SearchResponse) : null;
  } catch {
    return null;
  }
}

export async function searchJobs(request: SearchRequest, fresh = false): Promise<{ response: SearchResponse } | { error: SearchError }> {
  const key = `search:${JSON.stringify(request)}`;
  const hit = fresh ? null : stored(key);
  if (hit) return { response: hit };
  const result = await post("/api/vacantes", request);
  if (result.error === "ai_unavailable") return { error: "failed" };
  if (result.error) return { error: result.error === "site_limit" ? "limit" : result.error };
  const response = result.data as SearchResponse;
  if (!Array.isArray(response?.jobs) || !Array.isArray(response.warnings) || !Array.isArray(response.links)) return { error: "failed" };
  try {
    const capped = response.warnings.some((warning) => warning.code === "ai_unavailable" && warning.detail === "daily");
    if (capped || response.warnings.every((warning) => warning.code !== "ai_unavailable")) {
      const partial = response.warnings.some((warning) => warning.code !== "ai_unavailable");
      const expires = partial ? Date.now() + PARTIAL_LIFE : capped ? nextReset() : undefined;
      sessionStorage.setItem(key, JSON.stringify({ ...response, expires }));
    } else {
      sessionStorage.removeItem(key);
    }
  } catch {
    return { response };
  }
  return { response };
}
