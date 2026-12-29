import test from "node:test";
import assert from "node:assert/strict";
import { getQuotes, getStockQuote, normalizeQuote, searchStocks, getPriceHistory } from "../src/services/market.js";

test("unconfigured markets return explicitly labelled samples", async () => {
  const result = await getQuotes("US", fetch, "");
  assert.equal(result.mode, "demo");
  assert.ok(result.quotes.every((q) => q.source === "demo"));
});

test("normalization rejects invalid and mismatched quotes", () => {
  const stock = { symbol: "AAPL", price: 100 };
  assert.equal(normalizeQuote(stock, { symbol: "MSFT", close: "120", percent_change: "1" }), null);
  assert.equal(normalizeQuote(stock, { close: "bad", percent_change: "1" }), null);
  assert.equal(normalizeQuote(stock, { symbol: "AAPL", close: "120", percent_change: "1" }).price, 120);
});

test("provider failures fall back to clearly labelled samples", async () => {
  const result = await getQuotes("IN", async () => { throw new Error("offline"); }, "test-key");
  assert.equal(result.mode, "demo");
});

test("search filters provider results to the selected market", async () => {
  const fetcher = async () => ({ ok: true, json: async () => ({ data: [
    { symbol: "INFY", instrument_name: "Infosys", exchange: "NSE", country: "India", instrument_type: "Common Stock" },
    { symbol: "AAPL", instrument_name: "Apple", exchange: "NASDAQ", country: "United States", instrument_type: "Common Stock" },
  ] }) });
  const result = await searchStocks("IN", "Infosys", fetcher, "test-key");
  assert.deepEqual(result.results.map((s) => s.symbol), ["INFY"]);
});

test("quotes cannot cross currencies", async () => {
  const fetcher = async () => ({ ok: true, json: async () => ({ symbol: "AAPL", exchange: "NASDAQ", currency: "USD", close: "190", percent_change: "1" }) });
  await assert.rejects(getStockQuote("IN", "AAPL", "NASDAQ", fetcher, "test-key"), /unavailable/i);
});

test("history is unavailable without a provider key", async () => {
  assert.deepEqual(await getPriceHistory("IN", "INFY", "NSE", "1M", fetch, ""), { source: "unavailable", points: [] });
});

test("history rejects unsupported ranges", async () => {
  await assert.rejects(getPriceHistory("IN", "INFY", "NSE", "ALL", fetch, "test-key"), /range/i);
});
