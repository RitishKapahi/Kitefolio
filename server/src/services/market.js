import { catalog } from "../../../shared/catalog.js";

const cache = new Map();
const pending = new Map();
const TTL = 60 * 1000;

export function normalizeQuote(stock, quote) {
  const price = Number(quote?.close);
  const change = Number(quote?.percent_change);
  if (!quote || quote.status === "error" || !Number.isFinite(price) || price <= 0 || quote.close == null || quote.percent_change == null || !Number.isFinite(change)) return null;
  if (quote.symbol && quote.symbol.toUpperCase() !== stock.symbol) return null;
  return { ...stock, price, change, source: "twelve-data", timestamp: quote.datetime || null };
}

export async function getQuotes(market, fetcher = fetch, apiKey = process.env.TWELVE_DATA_API_KEY) {
  const stocks = catalog[market];
  if (!stocks) throw new Error("Unsupported market");
  const demo = () => ({ market, mode: "demo", quotes: stocks.map((s) => ({ ...s, source: "demo" })) });
  if (!apiKey) return demo();
  const cached = cache.get(market);
  if (cached && Date.now() - cached.time < TTL) return cached.data;
  if (pending.has(market)) return pending.get(market);
  const task = (async () => {
    try {
      const url = new URL("https://api.twelvedata.com/quote");
      url.searchParams.set("symbol", stocks.map((s) => `${s.symbol}:${s.exchange}`).join(","));
      const response = await fetcher(url, { headers: { Authorization: `apikey ${apiKey}` }, signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error("Provider unavailable");
      const body = await response.json();
      const quotes = stocks.map((stock) => normalizeQuote(stock, body[`${stock.symbol}:${stock.exchange}`] || body[stock.symbol]) || { ...stock, source: "demo" });
      const count = quotes.filter((q) => q.source === "twelve-data").length;
      const data = { market, mode: count === stocks.length ? "provider" : count ? "mixed" : "demo", quotes };
      cache.set(market, { time: Date.now(), data });
      return data;
    } catch {
      const data = demo();
      cache.set(market, { time: Date.now(), data });
      return data;
    }
    finally { pending.delete(market); }
  })();
  pending.set(market, task);
  return task;
}

const countries = { IN: "India", US: "United States" };
const currencies = { IN: "INR", US: "USD" };
const searchCache = new Map();
const quoteCache = new Map();
const historyCache = new Map();

async function providerRequest(endpoint, params, fetcher, apiKey) {
  const url = new URL(`https://api.twelvedata.com/${endpoint}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetcher(url, { headers: { Authorization: `apikey ${apiKey}` }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Market provider unavailable");
  const body = await response.json();
  if (body.status === "error") throw new Error("Market provider unavailable");
  return body;
}

export async function searchStocks(market, query, fetcher = fetch, apiKey = process.env.TWELVE_DATA_API_KEY) {
  if (!countries[market] || typeof query !== "string" || !/^[a-zA-Z0-9 .&^-]{2,50}$/.test(query)) throw new Error("Invalid search");
  if (!apiKey) return { mode: "demo", results: catalog[market].filter((s) => `${s.symbol} ${s.name}`.toLowerCase().includes(query.toLowerCase())) };
  const key = `${market}:${query.toLowerCase()}`;
  const cached = searchCache.get(key);
  if (cached && Date.now() - cached.time < 300000) return cached.data;
  const body = await providerRequest("symbol_search", { symbol: query, country: countries[market], outputsize: "50" }, fetcher, apiKey);
  const venues = market === "IN" ? ["NSE"] : ["NASDAQ", "NYSE", "AMEX"];
  const results = (body.data || []).filter((s) => /stock|equity|common/i.test(s.instrument_type || "") && s.country === countries[market] && s.symbol && venues.includes(s.exchange?.toUpperCase()))
    .slice(0, 50).map((s) => ({ symbol: s.symbol, name: s.instrument_name, exchange: s.exchange }));
  const data = { mode: "provider", results };
  if (searchCache.size >= 200) searchCache.delete(searchCache.keys().next().value);
  searchCache.set(key, { time: Date.now(), data });
  return data;
}

export async function getStockQuote(market, symbol, exchange, fetcher = fetch, apiKey = process.env.TWELVE_DATA_API_KEY) {
  if (!countries[market] || typeof symbol !== "string" || !/^[A-Z0-9.&^-]{1,24}$/i.test(symbol) || typeof exchange !== "string" || !/^[A-Z0-9 ._-]{1,40}$/i.test(exchange)) throw new Error("Invalid instrument");
  const sample = catalog[market].find((s) => s.symbol === symbol && s.exchange === exchange);
  if (!apiKey) { if (sample) return { ...sample, source: "demo" }; throw new Error("Quote unavailable"); }
  const cacheKey = `${market}:${symbol}:${exchange}`;
  const cached = quoteCache.get(cacheKey);
  if (cached && Date.now() - cached.time < 60000) return cached.quote;
  const quote = await providerRequest("quote", { symbol, exchange }, fetcher, apiKey);
  if (quote.currency !== currencies[market] || quote.exchange?.toUpperCase() !== exchange.toUpperCase()) throw new Error("Quote unavailable for selected market");
  const normalized = normalizeQuote({ symbol, exchange, name: quote.name || sample?.name || symbol }, quote);
  if (!normalized) throw new Error("Quote unavailable");
  if (quoteCache.size >= 500) quoteCache.delete(quoteCache.keys().next().value);
  quoteCache.set(cacheKey, { time: Date.now(), quote: normalized });
  return normalized;
}

export async function getPriceHistory(market, symbol, exchange, range, fetcher = fetch, apiKey = process.env.TWELVE_DATA_API_KEY) {
  const sizes = { "1W": 5, "1M": 22, "3M": 66 };
  if (!Object.hasOwn(sizes, range)) throw new Error("Invalid range");
  if (!apiKey) return { source: "unavailable", points: [] };
  const quote = await getStockQuote(market, symbol, exchange, fetcher, apiKey);
  const key = `${market}:${symbol}:${exchange}:${range}`;
  const cached = historyCache.get(key);
  if (cached && Date.now() - cached.time < 300000) return cached.data;
  const body = await providerRequest("time_series", { symbol, exchange, interval: "1day", outputsize: String(sizes[range]) }, fetcher, apiKey);
  const points = (body.values || []).filter((v) => typeof v.datetime === "string" && Number.isFinite(Number(v.close)) && Number(v.close) > 0)
    .slice(0, sizes[range]).reverse().map((v) => ({ date: v.datetime, close: Number(v.close) }));
  const data = { source: quote.source, points };
  if (historyCache.size >= 300) historyCache.delete(historyCache.keys().next().value);
  historyCache.set(key, { time: Date.now(), data });
  return data;
}
