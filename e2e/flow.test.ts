import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Key } from "selenium-webdriver";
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
  hrefs,
  interceptFetch,
  open,
  searchManually,
  startBrowser,
  tabTo,
  textOf,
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
    expect(await apiCalls(driver)).toEqual([]);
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
    expect(await hrefs(driver, '[data-testid="job-card"]')).toEqual(found.jobs.map((job) => job.url));
    expect(await hrefs(driver, '[data-testid="external-links"]')).toEqual(found.links.map((link) => link.url));
    const [call] = await apiCalls(driver);
    expect(JSON.parse(call.body).profile.title).toBe("Backend Developer");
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

  it("has no horizontal overflow at 375px on any step", async () => {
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
