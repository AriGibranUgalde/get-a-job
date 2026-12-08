import { describe, expect, it } from "vitest";
import { POST as perfil } from "@/app/api/perfil/route";
import { POST as vacantes } from "@/app/api/vacantes/route";

const huge = (extra: HeadersInit = {}) =>
  new Request("http://x", { method: "POST", headers: extra, body: JSON.stringify({ text: "a".repeat(70_000) }) });

describe("request size", () => {
  it("rejects bodies over 64 KB before parsing them", async () => {
    expect((await perfil(huge())).status).toBe(413);
    expect((await vacantes(huge())).status).toBe(413);
  });
  it("rejects a declared size over the limit without reading it", async () => {
    const declared = new Request("http://x", { method: "POST", headers: { "content-length": "999999" }, body: "{}" });
    expect((await perfil(declared)).status).toBe(413);
  });
});
