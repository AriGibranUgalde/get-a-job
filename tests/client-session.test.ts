import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDraft, searchRequest } from "@/lib/client/profile";
import { loadSession, saveSession } from "@/lib/client/session";

const items = new Map<string, string>();
beforeEach(() => {
  items.clear();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  });
});

const draft = { ...emptyDraft, title: "Contadora", languages: ["Inglés"], country: "" };
const found = { request: searchRequest(draft, "es"), response: { jobs: [], warnings: [], links: [] }, id: 2 };

describe("session", () => {
  it("returns what was saved", () => {
    saveSession({ draft, found });
    expect(loadSession()).toEqual({ draft, found });
  });

  it("ignores missing, broken or foreign values", () => {
    expect(loadSession()).toBeNull();
    for (const value of ["no json", "null", "{}", '{"draft":{"title":7}}']) {
      items.set("state", value);
      expect(loadSession()?.draft.title ?? "", value).toBe("");
    }
    items.set("state", JSON.stringify({ draft, found: { response: {} } }));
    expect(loadSession()).toEqual({ draft, found: null });
  });

  it("works without storage", () => {
    vi.stubGlobal("sessionStorage", undefined);
    expect(() => saveSession({ draft, found: null })).not.toThrow();
    expect(loadSession()).toBeNull();
  });
});
