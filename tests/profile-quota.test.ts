import { beforeEach, describe, expect, it, vi } from "vitest";

const chatJson = vi.fn();
vi.mock("@/lib/ai/groq", async (original) => ({ ...(await original<object>()), chatJson }));

const raw = { title: "Contadora", relatedTitles: [], yearsExperience: 1, skills: [], languages: [], country: "MX" };

async function app() {
  vi.resetModules();
  const { POST } = await import("@/app/api/perfil/route");
  const { AiUnavailable } = await import("@/lib/ai/groq");
  const send = async (ip: string) => {
    const response = await POST(
      new Request("http://x/api/perfil", { method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify({ text: "cv" }) }),
    );
    return [response.status, (await response.json()).error];
  };
  const down = () => chatJson.mockRejectedValue(new AiUnavailable("failed"));
  const up = () => chatJson.mockResolvedValue(raw);
  return { send, down, up };
}

beforeEach(() => {
  delete process.env.DATA_DIR;
  chatJson.mockReset().mockResolvedValue(raw);
});

describe("/api/perfil quota", () => {
  it("tells the site's cap apart from the visitor's own", async () => {
    const { send } = await app();
    for (let i = 0; i < 14; i++) await send(`10.1.0.${i}`);
    for (let i = 0; i < 7; i++) expect(await send("10.1.1.1")).toEqual([429, "site_limit"]);
  });
  it("answers limit when the visitor's own cap is used up", async () => {
    const { send } = await app();
    for (let i = 0; i < 10; i++) await send("10.2.0.1");
    expect(await send("10.2.0.1")).toEqual([429, "limit"]);
  });
  it("gives both counts back when the AI fails", async () => {
    const { send, down, up } = await app();
    down();
    for (let i = 0; i < 5; i++) expect(await send("10.3.0.1")).toEqual([503, "ai_unavailable"]);
    up();
    for (let i = 0; i < 5; i++) expect((await send("10.3.0.1"))[0]).toBe(200);
    for (let i = 0; i < 9; i++) expect((await send(`10.3.1.${i}`))[0]).toBe(200);
    expect(await send("10.3.2.1")).toEqual([429, "site_limit"]);
  });
  it("gives back only what the failed request took", async () => {
    const { send, down, up } = await app();
    for (let i = 0; i < 9; i++) await send("10.4.0.1");
    down();
    await send("10.4.0.1");
    up();
    expect((await send("10.4.0.1"))[0]).toBe(200);
    expect(await send("10.4.0.1")).toEqual([429, "limit"]);
  });
  it("stops calling the AI for an address that keeps failing", async () => {
    const { send, down } = await app();
    down();
    for (let i = 0; i < 20; i++) await send("10.5.0.1");
    expect(await send("10.5.0.1")).toEqual([429, "limit"]);
    expect(chatJson).toHaveBeenCalledTimes(20);
  });
  it("stops calling the AI when failures pile up across addresses", async () => {
    const { send, down } = await app();
    down();
    for (let i = 0; i < 28; i++) expect((await send(`10.6.0.${i}`))[0]).toBe(503);
    expect(await send("10.6.1.1")).toEqual([429, "site_limit"]);
    expect(chatJson).toHaveBeenCalledTimes(28);
  });
});
