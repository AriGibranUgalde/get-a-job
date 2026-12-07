import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { chatJson } from "@/lib/ai/groq";

const args = { name: "check", schema: z.object({ ok: z.boolean() }), system: "s", user: "u", maxTokens: 100 };
const reply = (content: string, status = 200) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("chatJson", () => {
  it("returns validated JSON using a strict schema", async () => {
    vi.stubEnv("GROQ_API_KEY", "test");
    const fetch = vi.fn().mockResolvedValue(reply('{"ok":true}'));
    vi.stubGlobal("fetch", fetch);
    await expect(chatJson(args)).resolves.toEqual({ ok: true });
    const sent = JSON.parse(fetch.mock.calls[0][1].body);
    expect(sent.response_format.json_schema.strict).toBe(true);
    expect(sent.response_format.json_schema.schema.additionalProperties).toBe(false);
    expect(sent.response_format.json_schema.schema.required).toEqual(["ok"]);
  });
  it("reports quota on HTTP 429", async () => {
    vi.stubEnv("GROQ_API_KEY", "test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply("", 429)));
    await expect(chatJson(args)).rejects.toMatchObject({ reason: "quota" });
  });
  it("fails when the content does not match the schema", async () => {
    vi.stubEnv("GROQ_API_KEY", "test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply('{"ok":"yes"}')));
    await expect(chatJson(args)).rejects.toMatchObject({ reason: "failed" });
  });
  it("fails without a key and never calls the network", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await expect(chatJson(args)).rejects.toMatchObject({ reason: "failed" });
    expect(fetch).not.toHaveBeenCalled();
  });
});
