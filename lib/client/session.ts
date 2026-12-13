import { emptyDraft, type Draft, type SearchRequest } from "@/lib/client/profile";
import type { SearchResponse } from "@/lib/types";

export type Found = { response: SearchResponse; request: SearchRequest; id: number };
export type Session = { draft: Draft; found: Found | null };

const KEY = "state";

const sameShape = (value: unknown, model: unknown) =>
  Array.isArray(model) ? Array.isArray(value) && value.every((item) => typeof item === "string") : typeof value === typeof model;

export function loadSession(): Session | null {
  try {
    const { draft, found } = JSON.parse(sessionStorage.getItem(KEY) ?? "null") ?? {};
    if (!draft) return null;
    const kept = Object.entries(emptyDraft).map(([key, model]) => [key, sameShape(draft[key], model) ? draft[key] : model]);
    const { response, request } = found ?? {};
    const usable = [response?.jobs, response?.warnings, response?.links].every(Array.isArray) && request?.profile;
    return { draft: Object.fromEntries(kept) as Draft, found: usable ? found : null };
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(session));
  } catch {}
}
