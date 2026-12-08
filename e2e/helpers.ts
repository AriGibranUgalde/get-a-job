import { By, Key, until, type WebDriver } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";
import type { SearchResponse } from "@/lib/types";

export const BASE_URL = (process.env.E2E_URL || "http://localhost:3000").replace(/\/$/, "");
const WAIT = 20_000;

export type Call = { url: string; body: string };

export async function startBrowser() {
  const options = new chrome.Options().addArguments("--headless=new", "--window-size=1280,900", "--lang=en-US");
  const driver = chrome.Driver.createSession(options);
  await driver.getSession();
  return driver;
}

export const testId = (id: string) => By.css(`[data-testid="${id}"]`);

export const find = (driver: WebDriver, id: string) => driver.wait(until.elementLocated(testId(id)), WAIT, `missing ${id}`);

export const count = async (driver: WebDriver, id: string) => (await driver.findElements(testId(id))).length;

export const idle = (driver: WebDriver) =>
  driver.wait(async () => (await driver.findElements(By.css("dialog.busy[open]"))).length === 0, WAIT, "loading stayed");

export const click = async (driver: WebDriver, id: string) => {
  await idle(driver);
  const element = await find(driver, id);
  await driver.wait(until.elementIsEnabled(element), WAIT);
  await element.click();
};

export const textOf = async (driver: WebDriver, id: string) => {
  const element = await find(driver, id);
  await driver.wait(async () => (await element.getText()).trim() !== "", WAIT, `empty ${id}`);
  return element.getText();
};

export async function hydrated(driver: WebDriver) {
  const start = await find(driver, "start");
  await driver.wait(
    () => driver.executeScript<boolean>("return Object.keys(arguments[0]).some((key) => key.startsWith('__reactProps'))", start),
    WAIT,
    "page did not hydrate",
  );
}

export async function land(driver: WebDriver) {
  await driver.get(BASE_URL);
  await driver.executeScript("sessionStorage.clear()");
  await hydrated(driver);
}

export const view = (driver: WebDriver, name: string) =>
  driver.wait(until.elementLocated(By.css(`.view-${name}`)), WAIT, `not on ${name}`);

export async function open(driver: WebDriver) {
  await land(driver);
  await click(driver, "start");
  await find(driver, "cv-input");
}

export async function interceptFetch(driver: WebDriver, search: SearchResponse | null = null) {
  await driver.executeScript(
    `const stub = arguments[0];
     const real = window.fetch.bind(window);
     window.__calls = [];
     window.fetch = (input, init) => {
       const url = String(input instanceof Request ? input.url : input);
       if (!url.includes("/api/")) return real(input, init);
       window.__calls.push({ url, body: String(init?.body ?? "") });
       if (stub && url.endsWith("/api/vacantes")) {
         return Promise.resolve(new Response(JSON.stringify(stub), { headers: { "content-type": "application/json" } }));
       }
       return real(input, init);
     };`,
    search,
  );
}

export const holdFetch = (driver: WebDriver) =>
  driver.executeScript(
    `window.__held = [];
     window.fetch = () => new Promise((resolve) => window.__held.push((status, body) =>
       resolve(new Response(JSON.stringify(body), { status }))));`,
  );

export const releaseFetch = async (driver: WebDriver, status: number, body: unknown = {}) => {
  await driver.wait(() => driver.executeScript<boolean>("return window.__held.length > 0"), WAIT, "no request");
  await driver.executeScript("window.__held.shift()(arguments[0], arguments[1])", status, body);
};

export const apiCalls = (driver: WebDriver) => driver.executeScript<Call[]>("return window.__calls");

export async function searchManually(driver: WebDriver, response: SearchResponse) {
  await interceptFetch(driver, response);
  await click(driver, "manual");
  await (await find(driver, "profile-title")).sendKeys("Backend Developer");
  for (const field of await driver.findElements(By.css("input[required]"))) {
    if (!(await field.getAttribute("value"))) await field.sendKeys("5");
  }
  await click(driver, "search");
  await find(driver, "external-links");
  await idle(driver);
}

export const hrefs = (driver: WebDriver, scope = "body") =>
  driver.executeScript<string[]>(
    "return [...document.querySelectorAll(arguments[0] + ' [href]')].map((element) => element.getAttribute('href'))",
    scope,
  );

export async function tabTo(driver: WebDriver, id: string) {
  for (let presses = 0; presses < 30; presses++) {
    await driver.actions().sendKeys(Key.TAB).perform();
    const focused = await driver.executeScript<boolean>(
      "return document.activeElement?.closest(`[data-testid=\"${arguments[0]}\"]`) != null",
      id,
    );
    if (focused) return;
  }
  throw new Error(`keyboard focus never reached ${id}`);
}
