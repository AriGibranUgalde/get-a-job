import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allow, clientIp, createStore, type Store } from "@/lib/limits";

describe("limits", () => {
  it("allows five profile readings per IP and day", async () => {
    const store = createStore();
    for (let i = 0; i < 5; i++) expect(await allow("perfil", "1.1.1.1", store)).toBe(true);
    expect(await allow("perfil", "1.1.1.1", store)).toBe(false);
    expect(await allow("perfil", "2.2.2.2", store)).toBe(true);
  });
  it("denies when the store fails", async () => {
    const broken = { incr: () => Promise.reject(new Error("disk")) } as unknown as Store;
    expect(await allow("perfil", "3.3.3.3", broken)).toBe(false);
  });
  it("keeps data on disk across restarts", async () => {
    const dir = mkdtempSync(join(tmpdir(), "store-"));
    await createStore(dir).set("k", "v");
    expect(await createStore(dir).get("k")).toBe("v");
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
