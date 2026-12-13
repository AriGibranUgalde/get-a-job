import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeCv, searchJobs } from "@/lib/client/api";
import { emptyDraft, searchRequest } from "@/lib/client/profile";
import { CvReadError } from "@/lib/cv/pdf";

const pdf = new File(["x"], "cv.pdf", { type: "application/pdf" });
const text = `ana@example.com ${"Contadora con experiencia en cierres mensuales. ".repeat(8)}`;
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const request = searchRequest({ ...emptyDraft, title: "Contadora" }, "es");
const fetchMock = vi.fn();

beforeEach(() => {
  const items = new Map<string, string>();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("analyzeCv", () => {
  it("sends only cleaned text", async () => {
    fetchMock.mockResolvedValue(reply(200, { profile: { title: "Contadora" } }));
    expect(await analyzeCv(pdf, async () => text)).toEqual({ profile: { title: "Contadora" } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/perfil");
    expect(Object.keys(JSON.parse(init.body))).toEqual(["text"]);
    expect(init.body).not.toContain("ana@example.com");
  });

  it("never calls the server when the file cannot be read", async () => {
    const fail = async () => {
      throw new CvReadError("too_many_pages");
    };
    expect(await analyzeCv(new File(["x"], "cv.txt", { type: "text/plain" }), async () => text)).toEqual({ error: "not_pdf" });
    expect(await analyzeCv(pdf, fail)).toEqual({ error: "too_many_pages" });
    expect(await analyzeCv(pdf, async () => "poco")).toEqual({ error: "no_text" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([[400, "invalid"], [429, "limit"], [503, "ai_unavailable"], [500, "failed"]])("maps status %i", async (status, error) => {
    fetchMock.mockResolvedValue(reply(status, {}));
    expect(await analyzeCv(pdf, async () => text)).toEqual({ error });
  });

  it("tells the site's daily cap apart from the visitor's", async () => {
    fetchMock.mockResolvedValueOnce(reply(429, { error: "site_limit" })).mockResolvedValueOnce(reply(429, { error: "limit" }));
    expect(await analyzeCv(pdf, async () => text)).toEqual({ error: "site_limit" });
    expect(await analyzeCv(pdf, async () => text)).toEqual({ error: "limit" });
  });

  it("reports a network failure", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    expect(await analyzeCv(pdf, async () => text)).toEqual({ error: "failed" });
  });
});

describe("searchJobs", () => {
  const found = { jobs: [], warnings: [], links: [] };

  it("reuses the stored response for the same criteria only", async () => {
    fetchMock.mockImplementation(async () => reply(200, found));
    await searchJobs(request);
    expect(await searchJobs(request)).toEqual({ response: found });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await searchJobs({ ...request, country: "MX" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  const failed = { code: "source_failed", detail: "Jooble" };
  const noAi = { code: "ai_unavailable", detail: "quota" };

  it.each([[[noAi]], [[failed, noAi]]])("does not store a response without AI scores", async (warnings) => {
    fetchMock.mockImplementation(async () => reply(200, { ...found, warnings }));
    await searchJobs(request);
    await searchJobs(request);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([failed, { code: "source_partial", detail: "Lever" }])("keeps a response with $code for ten minutes", async (warning) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const partial = { ...found, warnings: [warning] };
    fetchMock.mockImplementation(async () => reply(200, partial));
    await searchJobs(request);
    vi.advanceTimersByTime(9 * 60_000);
    expect(await searchJobs(request)).toEqual({ response: partial });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2 * 60_000);
    await searchJobs(request);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps a complete response for the whole session", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    fetchMock.mockImplementation(async () => reply(200, found));
    await searchJobs(request);
    vi.advanceTimersByTime(86_400_000);
    await searchJobs(request);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fetches again on a fresh search and stores the new answer", async () => {
    const newer = { ...found, links: [{ name: "LinkedIn", url: "https://linkedin.com" }] };
    fetchMock.mockResolvedValueOnce(reply(200, found)).mockResolvedValueOnce(reply(200, newer));
    await searchJobs(request);
    expect(await searchJobs(request, true)).toEqual({ response: newer });
    expect(await searchJobs(request)).toEqual({ response: newer });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps the stored answer when a fresh search fails", async () => {
    fetchMock.mockResolvedValueOnce(reply(200, found)).mockResolvedValueOnce(reply(500, {}));
    await searchJobs(request);
    expect(await searchJobs(request, true)).toEqual({ error: "failed" });
    expect(await searchJobs(request)).toEqual({ response: found });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("drops the stored answer when the fresh one cannot be stored", async () => {
    const unscored = { ...found, warnings: [noAi] };
    fetchMock.mockResolvedValueOnce(reply(200, found)).mockImplementation(async () => reply(200, unscored));
    await searchJobs(request);
    await searchJobs(request, true);
    expect(await searchJobs(request)).toEqual({ response: unscored });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("works without storage and rejects bad answers", async () => {
    vi.stubGlobal("sessionStorage", undefined);
    fetchMock.mockResolvedValueOnce(reply(200, found)).mockResolvedValueOnce(reply(429, {})).mockResolvedValueOnce(reply(200, {}));
    expect(await searchJobs(request)).toEqual({ response: found });
    expect(await searchJobs(request)).toEqual({ error: "limit" });
    expect(await searchJobs(request)).toEqual({ error: "failed" });
  });
});

describe("searchJobs after the daily scoring cap", () => {
  it("reuses the unscored answer until the cap resets at UTC midnight", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 0, 1, 23, 0) });
    const spent = { jobs: [], warnings: [{ code: "ai_unavailable", detail: "daily" }], links: [] };
    fetchMock.mockImplementation(async () => reply(200, spent));
    await searchJobs(request);
    await searchJobs(request);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(61 * 60_000);
    await searchJobs(request);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
