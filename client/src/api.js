import { catalog } from "../../shared/catalog.js";

const demo = {
  watchlist: [
    { symbol: "INFY", name: "Infosys", price: 1555.45, change: -1.6 },
    { symbol: "ONGC", name: "ONGC", price: 116.8, change: -0.09 },
    { symbol: "TCS", name: "Tata Consultancy", price: 3194.8, change: -0.25 },
    { symbol: "KPITTECH", name: "KPIT Technologies", price: 266.45, change: 3.54 },
    { symbol: "QUICKHEAL", name: "Quick Heal", price: 308.55, change: -0.15 },
    { symbol: "WIPRO", name: "Wipro", price: 577.75, change: 0.32 },
    { symbol: "M&M", name: "Mahindra & Mahindra", price: 779.8, change: -0.01 },
    { symbol: "RELIANCE", name: "Reliance Industries", price: 2112.4, change: 1.44 },
    { symbol: "HUL", name: "Hindustan Unilever", price: 512.4, change: 1.04 },
  ],
  summary: { equity: 3740, availableMargin: 3740, usedMargin: 0, openingBalance: 3740, holdingsCount: 13 },
  holdings: [
    { symbol: "RELIANCE", name: "Reliance Industries", quantity: 8, average: 1984.2, last: 2112.4, dayChange: 1.44 },
    { symbol: "INFY", name: "Infosys", quantity: 12, average: 1608.1, last: 1555.45, dayChange: -1.6 },
    { symbol: "TCS", name: "Tata Consultancy", quantity: 5, average: 3078.4, last: 3194.8, dayChange: -0.25 },
    { symbol: "HUL", name: "Hindustan Unilever", quantity: 7, average: 482.15, last: 512.4, dayChange: 1.04 },
  ],
  positions: [
    { symbol: "NIFTY 50", name: "Nifty 50 · MIS", quantity: 2, average: 22084.3, last: 22110.2, pnl: 51.8 },
    { symbol: "BANKNIFTY", name: "Bank Nifty · CNC", quantity: 1, average: 46820.0, last: 46742.5, pnl: -77.5 },
  ],
};

export async function loadQuotes(market) {
  const fallback = { market, mode: "demo", quotes: catalog[market].map((s) => ({ ...s, source: "demo" })) };
  const result = await get(`/api/market/quotes?market=${market}`, { data: fallback });
  return Array.isArray(result?.data?.quotes) ? result.data : fallback;
}

async function get(path, fallback) {
  try {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    return await response.json();
  } catch {
    return fallback;
  }
}

async function marketRequest(path, signal) {
  const response = await fetch(path, { signal });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Market data unavailable.");
  return body.data;
}
export function searchMarket(market, query, signal) {
  return marketRequest(`/api/market/search?${new URLSearchParams({ market, q: query })}`, signal);
}
export function fetchStockQuote(market, stock, signal) {
  return marketRequest(`/api/market/quote?${new URLSearchParams({ market, symbol: stock.symbol, exchange: stock.exchange })}`, signal);
}
export function fetchPriceHistory(market, stock, range, signal) {
  return marketRequest(`/api/market/history?${new URLSearchParams({ market, symbol: stock.symbol, exchange: stock.exchange, range })}`, signal);
}

export function loadDashboard() {
  return Promise.all([
    get("/api/market/watchlist", { data: demo.watchlist }),
    get("/api/portfolio/summary", { data: demo.summary }),
    get("/api/portfolio/holdings", { data: demo.holdings }),
    get("/api/portfolio/positions", { data: demo.positions }),
  ]).then(([watchlist, summary, holdings, positions]) => ({
    watchlist: watchlist.data,
    summary: summary.data,
    holdings: holdings.data,
    positions: positions.data,
  }));
}

export async function authenticate(mode, payload) {
  const response = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "content-type": "application/json" }, credentials: "include", body: JSON.stringify(payload) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Unable to complete account request.");
  return body.data;
}

async function portfolioRequest(path, options = {}) {
  const response = await fetch(path, { ...options, credentials: "include", headers: { "content-type": "application/json", ...options.headers } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Portfolio request failed.");
  return body.data;
}
export function loadPaperPortfolio(market) { return portfolioRequest(`/api/portfolio/${market}`); }
export function submitPaperOrder(market, order, idempotencyKey) { return portfolioRequest(`/api/portfolio/${market}/orders`, { method: "POST", headers: { "idempotency-key": idempotencyKey }, body: JSON.stringify(order) }); }
export function addPaperFundsRequest(market, amount) { return portfolioRequest(`/api/portfolio/${market}/funds`, { method: "POST", body: JSON.stringify({ amount }) }); }
