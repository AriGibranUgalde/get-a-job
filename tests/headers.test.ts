import { describe, expect, it } from "vitest";
import config from "@/next.config";

describe("security headers", () => {
  it("restricts what the page may load and requires HTTPS", async () => {
    const [{ headers }] = await config.headers!();
    const value = (key: string) => headers.find((header) => header.key === key)?.value;
    for (const rule of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"]) {
      expect(value("Content-Security-Policy")).toContain(rule);
    }
    expect(value("Content-Security-Policy")).not.toContain("unsafe-eval");
    expect(value("Strict-Transport-Security")).toBe("max-age=31536000");
  });
});
