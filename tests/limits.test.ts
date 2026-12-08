import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { allow, allowAi, clientIp, createStore, type Store } from "@/lib/limits";

describe("limits", () => {
  it("allows ten profile readings per IP and day", async () => {
    const store = createStore();
    for (let i = 0; i < 10; i++) expect(await allow("perfil", "1.1.1.1", store)).toBe(true);
    expect(await allow("perfil", "1.1.1.1", store)).toBe(false);
    expect(await allow("perfil", "2.2.2.2", store)).toBe(true);
  });
  it("does not keep a plain hash of the address", async () => {
    const dir = mkdtempSync(join(tmpdir(), "store-"));
    await allow("perfil", "1.2.3.4", createStore(dir));
    const saved = readFileSync(join(dir, "store.json"), "utf8");
    expect(saved).not.toContain("1.2.3.4");
    expect(saved).not.toContain(createHash("sha256").update("1.2.3.4").digest("hex"));
  });
  it("denies when the store fails", async () => {
    const fail = () => Promise.reject(new Error("disk"));
    const broken: Store = { incr: fail, get: fail, set: fail };
    expect(await allow("perfil", "3.3.3.3", broken)).toBe(false);
  });
  it("keeps data on disk across restarts", async () => {
    const dir = mkdtempSync(join(tmpdir(), "store-"));
    await createStore(dir).set("k", "v");
    expect(await createStore(dir).get("k")).toBe("v");
  });
  it.each(["", "{\"a\":", "null"])("starts empty and keeps a damaged file aside: %j", async (content) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const dir = mkdtempSync(join(tmpdir(), "store-"));
    writeFileSync(join(dir, "store.json"), content);
    expect(await allow("perfil", "1.1.1.1", createStore(dir))).toBe(true);
    expect(readFileSync(join(dir, "store.json.damaged"), "utf8")).toBe(content);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
  it("does not hide a file it cannot read", () => {
    const dir = mkdtempSync(join(tmpdir(), "store-"));
    mkdirSync(join(dir, "store.json"));
    expect(() => createStore(dir)).toThrow("EISDIR");
    expect(existsSync(join(dir, "store.json.damaged"))).toBe(false);
  });
  it.each(["perfil", "busqueda", "traduccion"] as const)("does not rewrite the file for a refused %s", async (scope) => {
    const dir = mkdtempSync(join(tmpdir(), "store-"));
    const file = join(dir, "store.json");
    const store = createStore(dir);
    while (await allow(scope, "1.1.1.1", store));
    utimesSync(file, 0, 0);
    expect(await allow(scope, "1.1.1.1", store)).toBe(false);
    expect(statSync(file).mtimeMs).toBe(0);
  });
  it("does not rewrite the file once a site cap is used up", async () => {
    const dir = mkdtempSync(join(tmpdir(), "store-"));
    const file = join(dir, "store.json");
    const store = createStore(dir);
    for (let i = 0; i < 14; i++) await allow("perfil", `1.1.2.${i}`, store);
    for (let i = 0; i < 22; i++) await allowAi("busqueda", store);
    utimesSync(file, 0, 0);
    expect(await allow("perfil", "1.1.3.1", store)).toBe(false);
    expect(await allowAi("busqueda", store)).toBe(false);
    expect(statSync(file).mtimeMs).toBe(0);
  });
  it("forgets expired values", async () => {
    const store = createStore();
    await store.set("k", "v", -1);
    expect(await store.get("k")).toBeNull();
  });
  it("trusts only the address added by the proxy", () => {
    const request = new Request("http://x", { headers: { "x-forwarded-for": "9.9.9.9, 4.4.4.4" } });
    expect(clientIp(request)).toBe("4.4.4.4");
    expect(clientIp(new Request("http://x"))).toBe("local");
  });
});
