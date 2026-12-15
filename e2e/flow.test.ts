import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { By, Key } from "selenium-webdriver";
import type { Driver } from "selenium-webdriver/chrome.js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cvPdf, EMAIL, PHONE } from "./fixtures/cv";
import { empty, found, hostile } from "./fixtures/search";
import {
  apiCalls,
  BASE_URL,
  click,
  count,
  find,
  holdFetch,
  hrefs,
  hydrated,
  idle,
  interceptFetch,
  land,
  open,
  releaseFetch,
  searchManually,
  startBrowser,
  tabTo,
  textOf,
  view,
} from "./helpers";

let driver: Driver;
let folder: string;
let pdf: string;
let notPdf: string;

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "e2e-"));
  pdf = join(folder, "cv.pdf");
  notPdf = join(folder, "cv.txt");
  await writeFile(pdf, cvPdf());
  await writeFile(notPdf, "Dana Ficticia, Backend Developer");
  driver = await startBrowser();
});

afterAll(async () => {
  await driver?.quit();
  if (folder) await rm(folder, { recursive: true, force: true });
});

const choose = async (file: string) => (await find(driver, "cv-input")).sendKeys(file);

describe("home page", () => {
  beforeEach(() => land(driver));

  it("offers the upload right away and explains the three steps", async () => {
    await find(driver, "cv-input");
    expect(await driver.findElements(By.css(".how li"))).toHaveLength(3);
    expect(await driver.findElements(By.css(".steps li"))).toHaveLength(3);
  });

  it("paints the intro column in the pen blue with white text", async () => {
    const style = await driver.executeScript<{ background: string; color: string }>(
      "const s = getComputedStyle(document.querySelector('.view-cv .intro')); return { background: s.backgroundColor, color: s.color }",
    );
    expect(style).toEqual({ background: "rgb(27, 58, 158)", color: "rgb(255, 255, 255)" });
  });

  it("draws the main button as a filled capsule and the secondary one as glass", async () => {
    const style = (id: string) =>
      driver.executeScript<{ radius: number; height: number; blur: string; shadow: string }>(
        `const e = document.querySelector('[data-testid="' + arguments[0] + '"]'); const s = getComputedStyle(e);
         return { radius: parseFloat(s.borderTopLeftRadius), height: e.getBoundingClientRect().height, blur: s.backdropFilter, shadow: s.boxShadow }`,
        id,
      );
    const main = await style("analyze");
    expect(main.radius).toBeGreaterThanOrEqual(main.height / 2);
    expect(main.shadow).not.toBe("none");
    const side = await style("manual");
    expect(side.radius).toBeGreaterThanOrEqual(side.height / 2);
    expect(side.blur).toContain("blur");
  });

  it("keeps the chosen file and the consent after visiting the profile", async () => {
    await interceptFetch(driver);
    await choose(pdf);
    await click(driver, "consent");
    await click(driver, "manual");
    await driver.navigate().back();
    await view(driver, "cv");

    expect(await driver.findElement(By.css(".filename")).getText()).toBe("cv.pdf");
    expect(await (await find(driver, "consent")).isSelected()).toBe(true);
    await click(driver, "analyze");
    await find(driver, "profile-title");
    expect(await apiCalls(driver)).toHaveLength(1);
  });
});

describe("missing page", () => {
  it("keeps the brand and offers a way back", async () => {
    await driver.get(`${BASE_URL}/no-existe`);
    await find(driver, "not-found");
    await find(driver, "brand");
    expect(await hrefs(driver, '[data-testid="not-found"]')).toEqual(["/"]);
  });
});

describe("CV step", () => {
  beforeEach(() => open(driver));

  it("sends redacted text and falls back to the manual form with a notice", async () => {
    await interceptFetch(driver);
    await choose(pdf);
    await click(driver, "consent");
    await click(driver, "analyze");

    await find(driver, "profile-title");
    expect(await textOf(driver, "notice")).not.toBe("");
    const calls = await apiCalls(driver);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain("/api/perfil");
    const { text } = JSON.parse(calls[0].body) as { text: string };
    expect(text).toContain("Backend Developer");
    expect(calls[0].body).not.toContain(EMAIL);
    expect(calls[0].body).not.toContain(PHONE);
    expect(calls[0].body).not.toMatch(/@|example\.com|5550/);
  });

  it("shows the first page of the chosen PDF and none for other files", async () => {
    await choose(pdf);
    await driver.wait(async () => (await driver.findElements(By.css(".preview[data-ready] canvas"))).length === 1, 20_000, "no preview");
    const width = await driver.executeScript<number>("return document.querySelector('.preview canvas').width");
    expect(width).toBe(900);

    await choose(notPdf);
    await driver.wait(async () => (await count(driver, "cv-preview")) === 0, 5_000, "preview stayed");
  });

  it("requires consent and rejects a file that is not a PDF", async () => {
    await interceptFetch(driver);
    await choose(notPdf);
    await click(driver, "analyze");

    expect(await (await find(driver, "consent")).isSelected()).toBe(false);
    expect(await count(driver, "profile-title")).toBe(0);
    expect(await count(driver, "notice")).toBe(0);

    await click(driver, "consent");
    await click(driver, "analyze");

    expect(await textOf(driver, "notice")).toContain("PDF");
    expect(await count(driver, "profile-title")).toBe(0);
    await find(driver, "cv-input");
    expect(await apiCalls(driver)).toEqual([]);

    await choose(pdf);
    await driver.wait(async () => (await count(driver, "notice")) === 0, 5_000, "stale notice");
  });

  it("starts with the keyboard only", async () => {
    await tabTo(driver, "cv-input");
    await tabTo(driver, "consent");
    await driver.actions().sendKeys(Key.SPACE).perform();
    expect(await (await find(driver, "consent")).isSelected()).toBe(true);
    await tabTo(driver, "manual");
    await driver.actions().sendKeys(Key.ENTER).perform();
    await find(driver, "profile-title");
  });
});

describe("results", () => {
  beforeEach(() => open(driver));

  it("shows job cards and external links for a manual profile", async () => {
    await searchManually(driver, found);

    expect(await count(driver, "job-card")).toBe(found.jobs.length);
    expect(await driver.findElements(By.css(".job aside"))).toHaveLength(0);
    expect(await hrefs(driver, '[data-testid="job-card"]')).toEqual(found.jobs.map((job) => job.url));
    expect(await hrefs(driver, '[data-testid="external-links"]')).toEqual(found.links.map((link) => link.url));
    const reason = await driver.findElement(By.css(".why p"));
    expect(await reason.isDisplayed()).toBe(false);
    await driver.findElement(By.css(".why summary")).click();
    expect(await reason.isDisplayed()).toBe(true);
    for (const summary of await driver.findElements(By.css(".job summary"))) {
      expect((await summary.getRect()).height).toBeGreaterThanOrEqual(24);
    }
    const [call] = await apiCalls(driver);
    expect(JSON.parse(call.body).profile.title).toBe("Backend Developer");
  });

  it("reads a job without leaving the results and marks what matches", async () => {
    await interceptFetch(driver, found);
    await click(driver, "manual");
    await (await find(driver, "profile-title")).sendKeys("Backend Developer");
    await (await driver.findElement(By.id("years"))).sendKeys("5");
    await (await driver.findElement(By.id("skills"))).sendKeys("internal");
    await click(driver, "search");

    expect(await textOf(driver, "matches")).toContain("internal");
    const url = await driver.getCurrentUrl();
    await click(driver, "read-job");
    const sheet = await find(driver, "job-sheet");
    await driver.wait(async () => (await sheet.findElement(By.css("mark")).getText()) === "internal", 5_000, "marked skill not visible");
    expect(await sheet.findElement(By.css("a.button")).getAttribute("href")).toBe(found.jobs[0].url);
    await click(driver, "job-close");
    await driver.wait(async () => (await count(driver, "job-sheet")) === 0, 5_000, "sheet stayed");
    expect(await driver.getCurrentUrl()).toBe(url);
  });

  it("reads a long job in paragraphs, with the apply button in reach and no focus ring on open", async () => {
    const long = Array(40).fill("We are hiring an engineer to build and maintain internal services.").join(" ");
    await searchManually(driver, { ...found, jobs: [{ ...found.jobs[0], description: long }] });
    await click(driver, "read-job");
    const panel = await find(driver, "job-sheet");
    expect(await driver.executeScript<string>("return document.activeElement.tagName")).toBe("H2");
    expect((await panel.findElements(By.css(".description p"))).length).toBeGreaterThan(2);
    const apply = await panel.findElement(By.css("a.button"));
    const rect = await driver.executeScript<{ top: number; bottom: number; height: number }>(
      "const r = arguments[0].getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: innerHeight }",
      apply,
    );
    expect(rect.top).toBeGreaterThanOrEqual(0);
    expect(rect.bottom).toBeLessThanOrEqual(rect.height);

    const measure = () =>
      driver.executeScript<{ left: number; right: number; top: number; bottom: number; width: number; vw: number; vh: number }>(
        "const r = arguments[0].getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, vw: innerWidth, vh: innerHeight }",
        panel,
      );
    await driver.wait(
      async () => {
        const frame = await measure();
        return Math.abs(frame.left - (frame.vw - frame.right)) <= 2 && Math.abs(frame.top - (frame.vh - frame.bottom)) <= 2;
      },
      5_000,
      "the job window is not centred",
    );
    expect((await measure()).width).toBeGreaterThanOrEqual(800);
  });

  it("orders the list by date when asked", async () => {
    const newer = { ...found.jobs[1], publishedAt: "2026-12-01T00:00:00.000Z" };
    await searchManually(driver, { ...found, jobs: [found.jobs[0], newer] });
    await (await driver.findElement(By.css('[data-testid="sort"] option[value="date"]'))).click();

    const first = await driver.findElement(By.css('[data-testid="job-card"] h2 a, [data-testid="job-card"] h3 a'));
    expect(await first.getAttribute("href")).toBe(newer.url);
  });

  it("keeps external links when there are no jobs", async () => {
    await searchManually(driver, empty);

    expect(await count(driver, "job-card")).toBe(0);
    expect(await hrefs(driver, '[data-testid="external-links"]')).toEqual(empty.links.map((link) => link.url));
  });

  it("never renders a javascript: URL as an href", async () => {
    await searchManually(driver, hostile);

    expect(await count(driver, "job-card")).toBe(hostile.jobs.length);
    expect((await hrefs(driver)).filter((href) => /^\s*javascript:/i.test(href))).toEqual([]);
  });
});

describe("refresh and loading overlay", () => {
  beforeEach(() => open(driver));

  const state = () =>
    driver.executeScript<{ open: boolean; locked: boolean; focused: string | null }>(
      `return {
         open: document.querySelector("dialog.busy").open,
         locked: getComputedStyle(document.documentElement).overflow === "hidden",
         focused: document.activeElement.getAttribute("data-testid"),
       }`,
    );

  it("removes the overlay when the CV analysis fails", async () => {
    await holdFetch(driver);
    await choose(pdf);
    await click(driver, "consent");
    await click(driver, "analyze");
    expect(await state()).toMatchObject({ open: true, locked: true });

    await releaseFetch(driver, 503);
    await find(driver, "profile-title");
    await idle(driver);
    expect(await state()).toMatchObject({ open: false, locked: false });
    expect(await textOf(driver, "notice")).not.toBe("");
  });

  it("lets the visitor cancel the wait", async () => {
    await searchManually(driver, found);
    await holdFetch(driver);
    await click(driver, "refresh");
    await (await find(driver, "cancel")).click();

    await idle(driver);
    expect(await (await find(driver, "refresh")).isEnabled()).toBe(true);
    await releaseFetch(driver, 200, empty);
    expect(await count(driver, "job-card")).toBe(found.jobs.length);
  });

  it("keeps the list when a refresh fails and replaces it when it works", async () => {
    await searchManually(driver, found);
    await holdFetch(driver);
    await click(driver, "refresh");

    expect(await state()).toMatchObject({ open: true, locked: true });
    expect(await textOf(driver, "loading")).not.toBe("");
    expect(await (await find(driver, "refresh")).isEnabled()).toBe(false);

    await releaseFetch(driver, 500);
    await idle(driver);
    expect(await state()).toEqual({ open: false, locked: false, focused: "refresh" });
    expect(await textOf(driver, "notice")).not.toBe("");
    expect(await count(driver, "job-card")).toBe(found.jobs.length);

    await click(driver, "refresh");
    await releaseFetch(driver, 200, empty);
    await idle(driver);
    expect(await count(driver, "job-card")).toBe(0);
    expect(await count(driver, "notice")).toBe(0);
  });
});

describe("privacy and brand", () => {
  beforeEach(() => open(driver));

  it("opens privacy over the page without losing what was typed", async () => {
    await click(driver, "manual");
    await (await find(driver, "profile-title")).sendKeys("Nurse");
    const url = await driver.getCurrentUrl();
    await click(driver, "privacy-link");
    await find(driver, "privacy-dialog");
    await click(driver, "privacy-close");

    await driver.wait(async () => (await count(driver, "privacy-dialog")) === 0, 5_000, "dialog stayed");
    expect(await driver.getCurrentUrl()).toBe(url);
    expect(await (await find(driver, "profile-title")).getAttribute("value")).toBe("Nurse");
    expect(await hrefs(driver, "footer")).toContain("/privacidad");
  });

  it("blurs the page behind the privacy window and lets the window itself be glass", async () => {
    await click(driver, "privacy-link");
    const dialog = await find(driver, "privacy-dialog");
    const blur = await driver.executeScript<{ backdrop: string; panel: string }>(
      `const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]);
       const backdrop = rules.find((rule) => rule.selectorText === ".sheet::backdrop");
       return { backdrop: backdrop ? backdrop.style.getPropertyValue("backdrop-filter") || backdrop.style.getPropertyValue("-webkit-backdrop-filter") : "", panel: getComputedStyle(arguments[0]).backdropFilter }`,
      dialog,
    );
    expect(blur.backdrop).toContain("blur");
    expect(blur.panel).toContain("blur");
  });

  it("closes privacy with the close button and by tapping outside", async () => {
    await click(driver, "privacy-link");
    await click(driver, "privacy-close");
    await driver.wait(async () => (await count(driver, "privacy-dialog")) === 0, 5_000, "dialog stayed");

    await click(driver, "privacy-link");
    const dialog = await find(driver, "privacy-dialog");
    await driver.executeScript("arguments[0].dispatchEvent(new MouseEvent('click', { bubbles: true }))", dialog);
    await driver.wait(async () => (await count(driver, "privacy-dialog")) === 0, 5_000, "dialog stayed");
  });

  it("returns to the home page from the brand and keeps the results", async () => {
    await searchManually(driver, found);
    await click(driver, "brand");
    await view(driver, "cv");
    await driver.findElement(By.css(".steps li:nth-child(3) button:enabled")).click();

    expect(await count(driver, "job-card")).toBe(found.jobs.length);
  });

  it("signs the main page and the privacy page", async () => {
    const mail = "mailto:gibran.ugalde@giblabs.dev";
    expect(await hrefs(driver, "footer")).toContain(mail);
    await driver.get(`${BASE_URL}/privacidad`);
    expect(await hrefs(driver, "footer")).toContain(mail);
  });

  it("serves the privacy page with a way back", async () => {
    await driver.get(`${BASE_URL}/privacidad`);

    expect(await hrefs(driver, "main")).toContain("/");
  });
});

describe("browser history", () => {
  beforeEach(() => open(driver));

  const back = async (name: string) => {
    await driver.navigate().back();
    await view(driver, name);
  };

  const forward = async (name: string) => {
    await driver.navigate().forward();
    await view(driver, name);
  };

  const focusedTag = () => driver.executeScript<string>("return document.activeElement.tagName");

  it("moves between screens and keeps the draft and the results", async () => {
    await searchManually(driver, found);

    await back("profile");
    expect(await (await find(driver, "profile-title")).getAttribute("value")).toBe("Backend Developer");
    await driver.wait(async () => (await focusedTag()) === "H1", 5_000, "heading not focused");
    await back("cv");
    await forward("profile");
    await forward("results");
    expect(await count(driver, "job-card")).toBe(found.jobs.length);
    expect(await driver.getCurrentUrl()).toBe(`${BASE_URL}/#vacantes`);

    await click(driver, "brand");
    await view(driver, "cv");
    await back("results");
  });

  it("keeps the profile and the results after a reload", async () => {
    await searchManually(driver, found);
    await driver.navigate().refresh();

    await view(driver, "results");
    expect(await count(driver, "job-card")).toBe(found.jobs.length);
    await back("profile");
    expect(await (await find(driver, "profile-title")).getAttribute("value")).toBe("Backend Developer");
  });

  it("opens the profile when the address asks for results that do not exist", async () => {
    await driver.get(`${BASE_URL}/robots.txt`);
    await driver.get(`${BASE_URL}/#vacantes`);

    await view(driver, "profile");
    expect(await driver.getCurrentUrl()).toBe(`${BASE_URL}/#perfil`);
  });

  it("drops a running search when going back", async () => {
    await searchManually(driver, found);
    await holdFetch(driver);
    await click(driver, "refresh");

    await back("profile");
    await idle(driver);
    await releaseFetch(driver, 200, empty);
    await forward("results");
    expect(await count(driver, "job-card")).toBe(found.jobs.length);
    expect(await (await find(driver, "refresh")).isEnabled()).toBe(true);
  });

  it("closes the privacy dialog when going back", async () => {
    await click(driver, "manual");
    await click(driver, "privacy-link");
    await find(driver, "privacy-dialog");

    await back("cv");
    await driver.wait(async () => (await count(driver, "privacy-dialog")) === 0, 5_000, "dialog stayed");
    await driver.wait(async () => (await focusedTag()) === "H1", 5_000, "heading not focused");
  });
});

describe("profile fields", () => {
  beforeEach(() => open(driver));

  const type = (id: string, ...keys: string[]) => driver.findElement(By.id(id)).sendKeys(...keys);

  it("keeps a chosen work mode readable while the pointer is over it", async () => {
    await click(driver, "manual");
    const chip = await driver.findElement(By.css(".chip"));
    await chip.click();
    await driver.actions().move({ origin: chip }).perform();
    const style = await driver.executeScript<{ background: string; color: string }>(
      "const s = getComputedStyle(arguments[0]); return { background: s.backgroundColor, color: s.color }",
      chip,
    );
    expect(style.background).toBe("rgb(27, 58, 158)");
    expect(style.color).toBe("rgb(255, 255, 255)");
  });

  it("sends the picked state and each language once", async () => {
    await interceptFetch(driver, found);
    await click(driver, "manual");
    await type("title", "Nurse");
    await type("years", "4");
    await (await driver.findElement(By.css('#country option[value="MX"]'))).click();
    await type("region", "queretaro", Key.ARROW_DOWN, Key.ENTER);
    await type("languages", "ingles", Key.ENTER);
    await type("languages", "English", Key.ENTER);
    await type("languages", "Zapoteco", Key.ENTER);
    expect(await driver.findElements(By.css(".token-field > .tags li"))).toHaveLength(2);
    await click(driver, "search");
    await find(driver, "external-links");

    const [call] = await apiCalls(driver);
    const body = JSON.parse(call.body);
    expect(body.region).toBe("Querétaro");
    expect(body.profile.languages).toHaveLength(2);
    expect(body.profile.languages[1]).toBe("Zapoteco");
  });
});

describe("narrow screen", () => {
  beforeAll(() =>
    driver.sendDevToolsCommand("Emulation.setDeviceMetricsOverride", {
      width: 375,
      height: 812,
      deviceScaleFactor: 1,
      mobile: false,
    }),
  );

  afterAll(() => driver.sendDevToolsCommand("Emulation.clearDeviceMetricsOverride", {}));

  const expectNoOverflow = async () => {
    const size = await driver.executeScript<{ viewport: number; content: number }>(
      "return { viewport: window.innerWidth, content: document.documentElement.scrollWidth }",
    );
    expect(size.viewport).toBe(375);
    expect(size.content).toBeLessThanOrEqual(size.viewport);
  };

  it("opens a job as a bottom sheet", async () => {
    await open(driver);
    await searchManually(driver, found);
    await click(driver, "read-job");
    const sheet = await find(driver, "job-sheet");
    const reach = () =>
      driver.executeScript<{ bottom: number; width: number }>(
        "const r = arguments[0].getBoundingClientRect(); return { bottom: Math.round(r.bottom), width: Math.round(r.width) }",
        sheet,
      );
    await driver.wait(async () => Math.abs((await reach()).bottom - 812) <= 2, 5_000, "job sheet did not settle at the bottom");
    expect((await reach()).width).toBe(375);
    await click(driver, "job-close");
  });

  it("opens privacy as a bottom sheet", async () => {
    await open(driver);
    await click(driver, "privacy-link");
    const dialog = await find(driver, "privacy-dialog");
    const reach = () =>
      driver.executeScript<{ bottom: number; width: number }>(
        "const r = arguments[0].getBoundingClientRect(); return { bottom: Math.round(r.bottom), width: Math.round(r.width) }",
        dialog,
      );
    await driver.wait(async () => Math.abs((await reach()).bottom - 812) <= 2, 5_000, "privacy did not settle at the bottom");
    expect((await reach()).width).toBe(375);
    await click(driver, "privacy-close");
  });

  it("has no horizontal overflow at 375px on any step", async () => {
    await land(driver);
    await expectNoOverflow();
    await open(driver);
    await expectNoOverflow();
    await click(driver, "manual");
    await find(driver, "profile-title");
    await expectNoOverflow();
    await open(driver);
    await searchManually(driver, found);
    await expectNoOverflow();
  });
});

describe("every screen width", () => {
  afterAll(() => driver.sendDevToolsCommand("Emulation.clearDeviceMetricsOverride", {}));

  it.each([320, 360, 414, 600, 768, 1024, 1280, 1440, 1920, 2560])("fits %ipx wide on every step", async (width) => {
    await driver.sendDevToolsCommand("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
    const overflow = () =>
      driver.executeScript<number>("return document.documentElement.scrollWidth - document.documentElement.clientWidth");
    await land(driver);
    expect(await overflow(), `${width} home`).toBeLessThanOrEqual(0);
    await searchManually(driver, found);
    expect(await overflow(), `${width} results`).toBeLessThanOrEqual(0);
    await driver.navigate().back();
    await view(driver, "profile");
    expect(await overflow(), `${width} profile`).toBeLessThanOrEqual(0);
  });
});

describe("first response", () => {
  it.each([["en-US,en;q=0.9", "en"], ["fr", "fr"], ["", "es"]])("arrives in the language asked for by %s", async (header, lang) => {
    const html = await (await fetch(BASE_URL, { headers: { "accept-language": header } })).text();
    expect(html).toContain(`<html lang="${lang}"`);
  });
});

describe("API", () => {
  it("rejects an invalid search body with 400", async () => {
    const response = await fetch(`${BASE_URL}/api/vacantes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profile: null }),
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid" });
  });
});
