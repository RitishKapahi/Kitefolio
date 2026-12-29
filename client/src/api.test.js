import { afterEach, describe, expect, it, vi } from "vitest";
import { submitPaperOrder } from "./api.js";

afterEach(() => vi.unstubAllGlobals());

describe("saved portfolio requests", () => {
  it("sends JSON, the session cookie, and a stable idempotency key", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ data: { cash: 900 } }) }));
    vi.stubGlobal("fetch", fetchMock);
    await submitPaperOrder("IN", { symbol: "INFY", exchange: "NSE", side: "buy", quantity: 1 }, "retry-key-123");
    const [path, options] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/portfolio/IN/orders");
    expect(options.credentials).toBe("include");
    expect(options.headers["content-type"]).toBe("application/json");
    expect(options.headers["idempotency-key"]).toBe("retry-key-123");
    expect(JSON.parse(options.body).quantity).toBe(1);
  });
});
