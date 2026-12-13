import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CvUpload } from "@/components/CvUpload";

const render = (busy: boolean) => renderToStaticMarkup(createElement(CvUpload, { busy, file: null, consent: false, onFile() {}, onConsent() {}, onAnalyze() {}, onManual() {} }));
const link = (busy: boolean) => render(busy).match(/<a [^>]*href="\/privacidad"[^>]*>/)?.[0];

describe("privacy link on the CV step", () => {
  it("is off only while the CV is being analysed", () => {
    expect(link(true)).toContain('aria-disabled="true"');
    expect(link(false)).not.toContain("aria-disabled");
  });
});
