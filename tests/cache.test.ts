import { afterEach, describe, expect, it, vi } from "vitest";
import { cachedJson, clearCache } from "@/lib/jobs/run";
import { greenhouse } from "@/lib/sources/greenhouse";
import type { Criteria } from "@/lib/types";

const signal = () => new AbortController().signal;

const deferred = () => {
  let answer!: (response: Response) => void;
  const fetch = vi.fn(
    (_url: string, init: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        answer = resolve;
        init.signal!.addEventListener("abort", () => reject(init.signal!.reason));
      }),
  );
  vi.stubGlobal("fetch", fetch);
  return { fetch, answer: (body: string) => answer(new Response(body)) };
};

afterEach(() => {
  vi.unstubAllGlobals();
  clearCache();
});

describe("cachedJson", () => {
  it("shares one request between concurrent callers", async () => {
    const { fetch, answer } = deferred();
    const both = Promise.all([cachedJson("https://a.com/x", signal()), cachedJson("https://a.com/x", signal())]);
    answer("[1]");
    expect(await both).toEqual([[1], [1]]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("keeps the shared request alive when one caller gives up", async () => {
    const { answer } = deferred();
    const impatient = new AbortController();
    const first = cachedJson("https://a.com/x", impatient.signal);
    const second = cachedJson("https://a.com/x", signal());
    impatient.abort(new Error("gave up"));
    await expect(first).rejects.toThrow("gave up");
    answer("[1]");
    expect(await second).toEqual([1]);
  });

  it("does not cache a failure", async () => {
    const fetch = vi.fn(async () => new Response("", { status: 500 }));
    vi.stubGlobal("fetch", fetch);
    await expect(cachedJson("https://a.com/x", signal())).rejects.toThrow("500");
    await expect(cachedJson("https://a.com/x", signal())).rejects.toThrow("500");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("evicts the oldest entries once the total size is too large", async () => {
    const body = JSON.stringify("x".repeat(25_000_000));
    const fetch = vi.fn(async () => new Response(body));
    vi.stubGlobal("fetch", fetch);
    for (const path of ["a", "b", "c", "c", "b", "a"]) await cachedJson(`https://a.com/${path}`, signal());
    expect(fetch).toHaveBeenCalledTimes(4);
  });
});

describe("company boards", () => {
  it("cache trimmed jobs with the years read from the full text", async () => {
    const content = `${"word ".repeat(3000)}5 years of experience`;
    const listing = { id: 1, title: "Accountant", absolute_url: "https://a.com/1", content };
    const fetch = vi.fn(async () => new Response(JSON.stringify({ jobs: [listing] })));
    vi.stubGlobal("fetch", fetch);
    const [first] = await greenhouse.search({} as Criteria, signal());
    const calls = fetch.mock.calls.length;
    const [second] = await greenhouse.search({} as Criteria, signal());
    expect(first.description).toHaveLength(8000);
    expect(first.minYears).toBe(5);
    expect(second).toBe(first);
    expect(fetch).toHaveBeenCalledTimes(calls);
  });
});
