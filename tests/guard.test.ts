import { beforeEach, describe, expect, it, vi } from "vitest";

const chatJson = vi.fn();
vi.mock("@/lib/ai/groq", async (original) => ({ ...(await original<object>()), chatJson }));

const search = vi.fn(async () => ({ jobs: [], warnings: [], links: [] }));
vi.mock("@/lib/jobs/search", () => ({ search }));

async function load() {
  vi.resetModules();
  const limits = await import("@/lib/limits");
  const { searchTerms } = await import("@/lib/ai/terms");
  const perfil = await import("@/app/api/perfil/route");
  const vacantes = await import("@/app/api/vacantes/route");
  return { ...limits, searchTerms, perfil: perfil.POST, vacantes: vacantes.POST };
}

const profile = { title: "Contador", relatedTitles: [], yearsExperience: 1, skills: [], languages: [], country: "" };
const valid = {
  perfil: { text: "contadora" },
  vacantes: { profile, modes: [], country: "", region: "", locale: "es" },
};
const limits = { perfil: 5, vacantes: 20 };

const request = (body: string, site?: string) =>
  new Request("http://x/api", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "7.0.0.1", ...(site && { "sec-fetch-site": site }) },
    body,
  });

beforeEach(() => {
  delete process.env.DATA_DIR;
  search.mockClear();
  chatJson.mockReset().mockImplementation(async ({ name }) =>
    name === "terms" ? { english: "Accountant", local: "" } : { ...profile },
  );
});

describe.each(["perfil", "vacantes"] as const)("POST /api/%s from another site", (name) => {
  it("is refused before parsing and without counting", async () => {
    const app = await load();
    const broken = request("not json", "cross-site");
    expect((await app[name](broken)).status).toBe(403);
    expect(broken.bodyUsed).toBe(false);
    for (let i = 0; i < 40; i++) {
      expect((await app[name](request(JSON.stringify(valid[name]), "cross-site"))).status).toBe(403);
    }
    expect(chatJson).not.toHaveBeenCalled();
    expect(search).not.toHaveBeenCalled();
    for (let i = 0; i < limits[name]; i++) {
      expect((await app[name](request(JSON.stringify(valid[name]), "same-origin"))).status).toBe(200);
    }
  });
  it("keeps working without the header", async () => {
    const app = await load();
    expect((await app[name](request(JSON.stringify(valid[name])))).status).toBe(200);
  });
});

describe("title translation budget", () => {
  it("charges only titles that are not stored", async () => {
    const app = await load();
    for (let i = 0; i < 30; i++) await app.searchTerms("Contador", "BR");
    for (let i = 0; i < 19; i++) expect(await app.allowAi("terminos")).toBe(true);
    expect(await app.allowAi("terminos")).toBe(false);
    expect(await app.searchTerms("Contador", "BR")).toEqual(["Contador", "Accountant"]);
  });
  it("returns the original title and stores nothing without budget", async () => {
    const app = await load();
    for (let i = 0; i < 20; i++) await app.allowAi("terminos");
    const set = vi.spyOn(app.getStore(), "set");
    expect(await app.searchTerms("Chofer", "BR")).toEqual(["Chofer"]);
    expect(chatJson).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });
});
