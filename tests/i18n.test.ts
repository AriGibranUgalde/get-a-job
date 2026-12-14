import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalogs, direction, isLanguage, pickLanguage, requestedLanguage, validTranslation, type Messages } from "@/lib/i18n";
import { sources } from "@/lib/sources";

const chatJson = vi.fn();
vi.mock("@/lib/ai/groq", () => ({ chatJson: (input: unknown) => chatJson(input) }));

const echo = async ({ user }: { user: string }) =>
  Object.fromEntries(Object.entries(JSON.parse(user) as Messages).map(([key, text]) => [key, `ja ${text}`]));

async function load() {
  vi.resetModules();
  return (await import("@/lib/i18n/translate")).getMessages;
}

beforeEach(() => {
  delete process.env.DATA_DIR;
  chatJson.mockReset();
  chatJson.mockImplementation(echo);
});

describe("language codes", () => {
  it("picks the first real language of the browser", () => {
    expect(pickLanguage(["es-MX"])).toBe("es");
    expect(pickLanguage(["ja", "en-GB"])).toBe("ja");
    expect(pickLanguage(["zz", "toString", "PT-br"])).toBe("pt");
    expect(pickLanguage([])).toBe("en");
  });

  it("accepts only ISO 639-1 codes", () => {
    expect(isLanguage("sw")).toBe(true);
    for (const code of ["zz", "", "es-MX", "spa", "ES", "en,fr", "constructor"]) expect(isLanguage(code), code).toBe(false);
  });

  it("knows which languages read right to left", () => {
    expect(direction("ar")).toBe("rtl");
    expect(direction("he")).toBe("rtl");
    expect(direction("es")).toBe("ltr");
  });
});

describe("catalogs", () => {
  it("ships six languages", () => {
    expect(Object.keys(catalogs).sort()).toEqual(["de", "en", "es", "fr", "it", "pt"]);
  });

  it("names every job source in the privacy text", () => {
    for (const [code, catalog] of Object.entries(catalogs)) {
      const text = Object.entries(catalog)
        .filter(([key]) => key.startsWith("privacy.sources"))
        .map(([, value]) => value)
        .join(" ");
      for (const source of sources) expect(text, `${code} ${source.name}`).toContain(source.name);
    }
  });
});

describe("validTranslation", () => {
  const base = { a: "Jobs: {n}", b: "Search" };

  it("accepts the same keys and variables", () => {
    expect(validTranslation(base, { a: "{n} ofertas", b: "Buscar" })).toBe(true);
  });

  it("rejects anything else", () => {
    const bad = [
      null,
      "text",
      ["{n}", "x"],
      { a: "{n}" },
      { a: "{n}", b: "x", c: "y" },
      { a: "Ofertas", b: "Buscar" },
      { a: "{n} {m}", b: "Buscar" },
      { a: "{n}", b: " " },
      { a: "{n}", b: 2 },
    ];
    for (const candidate of bad) expect(validTranslation(base, candidate), JSON.stringify(candidate)).toBe(false);
  });
});

describe("getMessages", () => {
  const english = { messages: catalogs.en, code: "en", machine: false };

  it("serves bundled languages without the model", async () => {
    const getMessages = await load();
    expect(await getMessages("fr", "ip")).toEqual({ messages: catalogs.fr, code: "fr", machine: false });
    expect(chatJson).not.toHaveBeenCalled();
  });

  it("never calls the model for an invalid code", async () => {
    const getMessages = await load();
    expect(await getMessages("zz", "ip")).toEqual(english);
    expect(chatJson).not.toHaveBeenCalled();
  });

  it("translates in blocks of 30 keys and reuses the stored result", async () => {
    const getMessages = await load();
    const first = await getMessages("ja", "ip");
    expect(first.code).toBe("ja");
    expect(first.machine).toBe(true);
    expect(validTranslation(catalogs.en, first.messages)).toBe(true);
    const blocks = Math.ceil(Object.keys(catalogs.en).length / 30);
    expect(chatJson).toHaveBeenCalledTimes(blocks);
    expect(await getMessages("ja", "ip")).toEqual(first);
    expect(chatJson).toHaveBeenCalledTimes(blocks);
  });

  it("forgets stored blocks after 90 days", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const getMessages = await load();
      await getMessages("ja", "ip");
      chatJson.mockClear();
      vi.advanceTimersByTime(89 * 86_400_000);
      await getMessages("ja", "ip");
      expect(chatJson).not.toHaveBeenCalled();
      vi.advanceTimersByTime(2 * 86_400_000);
      await getMessages("ja", "ip");
      expect(chatJson).toHaveBeenCalledTimes(Math.ceil(Object.keys(catalogs.en).length / 30));
    } finally {
      vi.useRealTimers();
    }
  });

  it("translates once for simultaneous requests", async () => {
    const getMessages = await load();
    await Promise.all([getMessages("ja", "ip"), getMessages("ja", "ip")]);
    expect(chatJson).toHaveBeenCalledTimes(Math.ceil(Object.keys(catalogs.en).length / 30));
  });

  it("keeps finished blocks when a later one fails", async () => {
    const getMessages = await load();
    chatJson.mockImplementationOnce(echo).mockRejectedValueOnce(new Error("quota"));
    expect(await getMessages("ja", "ip")).toEqual(english);
    chatJson.mockClear();
    expect((await getMessages("ja", "ip")).code).toBe("ja");
    expect(chatJson).toHaveBeenCalledTimes(Math.ceil(Object.keys(catalogs.en).length / 30) - 1);
  });

  it("falls back to English when a translation loses keys", async () => {
    const getMessages = await load();
    chatJson.mockResolvedValue({ "app.name": "x" });
    expect(await getMessages("ja", "ip")).toEqual(english);
  });

  it("returns English once the daily quota is used up", async () => {
    const getMessages = await load();
    for (const code of ["ja", "ko", "sv"]) expect((await getMessages(code, "ip")).code).toBe(code);
    chatJson.mockClear();
    expect(await getMessages("da", "ip")).toEqual(english);
    expect(chatJson).not.toHaveBeenCalled();
    expect((await getMessages("ja", "ip")).code).toBe("ja");
  });
});

describe("requestedLanguage", () => {
  it("reads the first real language the browser asks for, and Spanish when it says nothing", () => {
    expect(requestedLanguage("en-US,en;q=0.9,es;q=0.8")).toBe("en");
    expect(requestedLanguage("*, pt-BR;q=0.9")).toBe("pt");
    expect(requestedLanguage(null)).toBe("es");
    expect(requestedLanguage("")).toBe("es");
  });
});
