import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { catalogs } from "@/lib/i18n";
import { allow, allowAi, createStore } from "@/lib/limits";

const chatJson = vi.fn();
vi.mock("@/lib/ai/groq", () => ({ chatJson: (input: unknown) => chatJson(input) }));

async function route() {
  vi.resetModules();
  const { GET } = await import("@/app/api/i18n/route");
  return async (lang: string, ip: string, site?: string) => {
    const headers: Record<string, string> = { "x-forwarded-for": ip };
    if (site) headers["sec-fetch-site"] = site;
    return (await GET(new Request(`http://x/api/i18n?lang=${lang}`, { headers }))).json();
  };
}

const temp = () => mkdtempSync(join(tmpdir(), "store-"));
const saved = (dir: string) => Object.keys(JSON.parse(readFileSync(join(dir, "store.json"), "utf8")));

beforeEach(() => {
  delete process.env.DATA_DIR;
  chatJson.mockReset().mockImplementation(async ({ user }: { user: string }) => JSON.parse(user));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("global daily caps", () => {
  it("stops profile readings for everyone after 14, until the next day", async () => {
    vi.useFakeTimers({ now: new Date("2026-03-01T10:00:00Z") });
    const store = createStore();
    for (let i = 0; i < 14; i++) expect(await allow("perfil", `10.0.0.${i}`, store)).toBe(true);
    expect(await allow("perfil", "10.0.1.1", store)).toBe(false);
    vi.setSystemTime(new Date("2026-03-02T10:00:00Z"));
    expect(await allow("perfil", "10.0.1.1", store)).toBe(true);
  });
  it("does not count requests already refused for their address", async () => {
    const store = createStore();
    for (let i = 0; i < 40; i++) await allow("perfil", "10.0.0.1", store);
    for (let i = 0; i < 4; i++) expect(await allow("perfil", `10.0.2.${i}`, store)).toBe(true);
  });
  it("caps AI use for searches without refusing the searches", async () => {
    const store = createStore();
    for (let i = 0; i < 22; i++) expect(await allowAi("busqueda", store)).toBe(true);
    expect(await allowAi("busqueda", store)).toBe(false);
    expect(await allow("busqueda", "10.0.0.1", store)).toBe(true);
  });
});

describe("IPv6", () => {
  it("shares one limit across a /64", async () => {
    const store = createStore();
    const same = ["2001:db8:1:2::1", "2001:0DB8:0001:0002:ffff::2", "2001:db8:1:2:3:4:5:6", "2001:db8:1:2::9%eth0", "2001:db8:1:2::"];
    for (const ip of [...same, ...same]) expect(await allow("perfil", ip, store)).toBe(true);
    expect(await allow("perfil", "2001:db8:1:2:abcd::1", store)).toBe(false);
    expect(await allow("perfil", "2001:db8:1:3::1", store)).toBe(true);
  });
  it("keeps IPv4-mapped addresses apart", async () => {
    const store = createStore();
    for (let i = 0; i < 10; i++) await allow("perfil", "::ffff:1.1.1.1", store);
    expect(await allow("perfil", "::ffff:1.1.1.1", store)).toBe(false);
    expect(await allow("perfil", "::ffff:2.2.2.2", store)).toBe(true);
  });
});

describe("expired entries", () => {
  it("are removed from disk on load", () => {
    const dir = temp();
    const entries = { old: { value: "1", expires: 1 }, kept: { value: "2", expires: null } };
    writeFileSync(join(dir, "store.json"), JSON.stringify(entries));
    createStore(dir);
    expect(saved(dir)).toEqual(["kept"]);
  });
  it("are removed from disk within an hour without any write", async () => {
    vi.useFakeTimers();
    const dir = temp();
    const store = createStore(dir);
    await store.set("short", "1", 60);
    await store.set("kept", "2");
    vi.advanceTimersByTime(3_600_000);
    expect(saved(dir)).toEqual(["kept"]);
  });
});

describe("/api/i18n", () => {
  const english = { messages: catalogs.en, code: "en", machine: false };

  it("never starts a translation for another site", async () => {
    const get = await route();
    expect(await get("ja", "10.0.0.1", "cross-site")).toEqual(english);
    expect(chatJson).not.toHaveBeenCalled();
    expect((await get("fr", "10.0.0.1", "cross-site")).code).toBe("fr");
    expect((await get("ja", "10.0.0.1", "same-origin")).code).toBe("ja");
    expect((await get("ja", "10.0.0.2", "cross-site")).code).toBe("ja");
  });
  it("does not let a cross-site request hold back a simultaneous own request", async () => {
    const get = await route();
    const [other, own] = await Promise.all([get("ja", "10.0.0.1", "cross-site"), get("ja", "10.0.0.2", "same-origin")]);
    expect([other.code, own.code]).toEqual(["en", "ja"]);
  });
  it("translates at most three new languages a day for everyone", async () => {
    const get = await route();
    for (const [i, code] of ["ja", "ko", "sv"].entries()) expect((await get(code, `10.0.0.${i}`)).code).toBe(code);
    chatJson.mockClear();
    expect(await get("da", "10.0.0.9")).toEqual(english);
    expect(chatJson).not.toHaveBeenCalled();
    expect((await get("ja", "10.0.0.9")).code).toBe("ja");
    expect((await get("de", "10.0.0.9")).code).toBe("de");
  });
});
