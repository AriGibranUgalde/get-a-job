import { afterEach, describe, expect, it, vi } from "vitest";
import manifest from "@/app/manifest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { DESCRIPTION, jsonLd, privacyMetadata, siteMetadata, SITE_URL, TITLE } from "@/lib/site";
import { CONTACT } from "@/lib/client/contact";
import { catalogs } from "@/lib/i18n";

const URL_NOW = "https://get-a-job.giblabs.dev";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("site URL", () => {
  it("defaults to the public host", () => {
    expect(SITE_URL).toBe(URL_NOW);
  });

  it("can be overridden and drops the trailing slash", async () => {
    vi.stubEnv("SITE_URL", "https://example.test/");
    vi.resetModules();
    expect((await import("@/lib/site")).SITE_URL).toBe("https://example.test");
  });

  it("ignores an empty override", async () => {
    vi.stubEnv("SITE_URL", "");
    vi.resetModules();
    expect((await import("@/lib/site")).SITE_URL).toBe(URL_NOW);
  });
});

describe("metadata", () => {
  it("fits a search result", () => {
    expect(TITLE.length).toBeLessThanOrEqual(60);
    expect(DESCRIPTION.length).toBeGreaterThanOrEqual(70);
    expect(DESCRIPTION.length).toBeLessThanOrEqual(160);
    for (const term of [/vacantes/i, /empleo/i, /\bCV\b/, /México/]) expect(`${TITLE} ${DESCRIPTION}`).toMatch(term);
  });

  it("declares the canonical host whatever host served the request", () => {
    expect(String(siteMetadata.metadataBase)).toBe(`${URL_NOW}/`);
    expect(siteMetadata.alternates).toEqual({ canonical: "/" });
    expect(privacyMetadata.alternates).toEqual({ canonical: "/privacidad" });
  });

  it("keeps a share image on the privacy page", () => {
    expect(privacyMetadata.openGraph).toMatchObject({ url: "/privacidad", locale: "es_MX" });
    expect(JSON.stringify(privacyMetadata.openGraph)).toContain("/opengraph-image");
    expect(JSON.stringify(privacyMetadata.twitter)).toContain("/twitter-image");
  });

  it("describes a free web application without the email", () => {
    expect(jsonLd).toMatchObject({
      "@type": "WebApplication",
      url: `${URL_NOW}/`,
      isAccessibleForFree: true,
      author: { "@type": "Person", name: CONTACT.name },
    });
    expect(JSON.stringify(jsonLd)).not.toContain("@icloud");
  });
});

describe("crawling files", () => {
  it("blocks the API and points to the sitemap", () => {
    expect(robots()).toEqual({ rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${URL_NOW}/sitemap.xml` });
  });

  it("lists only real pages", () => {
    expect(sitemap().map(({ url }) => url)).toEqual([`${URL_NOW}/`, `${URL_NOW}/privacidad`]);
  });

  it("uses the existing icon in the manifest", () => {
    expect(manifest()).toMatchObject({ lang: "es", start_url: "/" });
    expect(manifest().icons?.map(({ src }) => src)).toContain("/icon.svg");
  });

  it("explains the site in every bundled language", () => {
    for (const catalog of Object.values(catalogs)) {
      for (const key of ["about.title", "about.what", "home.cv", "home.profile", "home.results", "home.start"]) expect(catalog).toHaveProperty([key]);
    }
  });
});
