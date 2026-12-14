import { describe, expect, it, vi } from "vitest";
import { onRequestError } from "@/instrumentation";

describe("onRequestError", () => {
  it("writes one structured line without the query string or the message", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    onRequestError(new TypeError("ana@example.com failed"), { path: "/api/perfil?text=ana", method: "POST" });
    expect(JSON.parse(log.mock.calls[0][0])).toEqual({ level: "error", method: "POST", path: "/api/perfil", error: "TypeError" });
    log.mockRestore();
  });
});
