import { beforeEach, describe, expect, it, vi } from "vitest";

const chatJson = vi.fn();
vi.mock("@/lib/ai/groq", async (original) => ({ ...(await original<object>()), chatJson }));

const { readProfile } = await import("@/lib/ai/profile");
const { POST } = await import("@/app/api/perfil/route");
const { AiUnavailable } = await import("@/lib/ai/groq");

const raw = {
  title: "Contadora",
  relatedTitles: ["a", "b", "c", "d", "e", "f"],
  yearsExperience: -3,
  skills: Array.from({ length: 40 }, (_, i) => `s${i}`),
  languages: Array.from({ length: 12 }, (_, i) => `l${i}`),
  country: "México",
};

const send = (text: unknown, ip: string) =>
  POST(new Request("http://x/api/perfil", { method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify({ text }) }));

beforeEach(() => {
  chatJson.mockReset().mockResolvedValue(raw);
});

describe("profile", () => {
  it("bounds what the model returns", async () => {
    const profile = await readProfile("cv");
    expect(profile.yearsExperience).toBe(0);
    expect(profile.country).toBe("");
    expect([profile.relatedTitles.length, profile.skills.length, profile.languages.length]).toEqual([5, 25, 8]);
    chatJson.mockResolvedValue({ ...raw, yearsExperience: 90, country: "mx" });
    expect(await readProfile("cv")).toMatchObject({ yearsExperience: 60, country: "MX" });
  });
  it("tells the model the date of each reading", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    for (const day of ["2031-01-01", "2031-01-02"]) {
      vi.setSystemTime(new Date(`${day}T12:00:00Z`));
      await readProfile("cv");
      expect(chatJson.mock.lastCall?.[0].system).toContain(`Today is ${day}.`);
    }
    vi.useRealTimers();
  });
  it("redacts again on the server", async () => {
    await send("ana@correo.com contadora", "5.0.0.1");
    expect(chatJson.mock.calls[0][0].user).not.toContain("correo");
  });
  it("rejects empty or oversized text", async () => {
    expect((await send("a".repeat(8001), "5.0.0.2")).status).toBe(400);
    expect((await send(7, "5.0.0.2")).status).toBe(400);
    expect(chatJson).not.toHaveBeenCalled();
  });
  it("limits requests per IP", async () => {
    for (let i = 0; i < 10; i++) expect((await send("cv", "5.0.0.3")).status).toBe(200);
    expect((await send("cv", "5.0.0.3")).status).toBe(429);
  });
  it("answers 503 when the model is unavailable", async () => {
    chatJson.mockRejectedValue(new AiUnavailable("quota"));
    expect((await send("cv", "5.0.0.4")).status).toBe(503);
  });
});
