import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { holdings, positions, summary, watchlist } from "./data.js";
import { authRouter } from "./routes/auth.js";
import { portfolioRouter } from "./routes/portfolio.js";
import { connectDatabase, databaseConfigured } from "./config/database.js";
import { getQuotes, getStockQuote, searchStocks, getPriceHistory } from "./services/market.js";

export const app = express();
app.disable("x-powered-by");
const proxyHops = Number(process.env.TRUST_PROXY_HOPS ?? (process.env.NODE_ENV === "production" ? 1 : 0));
if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 3) throw new Error("TRUST_PROXY_HOPS must be an integer from 0 to 3.");
app.set("trust proxy", proxyHops);
app.use((req, res, next) => { req.id = randomUUID(); res.setHeader("x-request-id", req.id); next(); });
app.use(helmet());
const allowedOrigins = (process.env.CLIENT_ORIGIN || (process.env.NODE_ENV === "production" ? "" : "http://localhost:5173"))
  .split(",").map((value) => value.trim()).filter(Boolean);
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use((req, res, next) => {
  if (!req.path.startsWith("/api/") || !["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  const origin = req.get("origin");
  if (!origin) return next();
  const sameOrigin = `${req.protocol}://${req.get("host")}`;
  if (origin !== sameOrigin && !allowedOrigins.includes(origin)) return res.status(403).json({ error: "Request origin is not allowed." });
  return next();
});
app.use(cookieParser());
app.use(express.json({ limit: "32kb" }));

app.get("/health", (_req, res) => res.json({ status: "ok", service: "kitefolio-api" }));
app.get("/readyz", async (_req, res) => {
  const persistence = databaseConfigured() ? "mongodb" : "browser-demo";
  try {
    if (databaseConfigured()) await connectDatabase();
    return res.json({ status: "ready", persistence });
  } catch {
    return res.status(503).json({ status: "not-ready", persistence });
  }
});
app.get("/api/market/watchlist", (_req, res) => res.json({ data: watchlist }));
app.get("/api/market/quotes", rateLimit({ windowMs: 60000, limit: 60, standardHeaders: "draft-7", legacyHeaders: false }), async (req, res, next) => {
  if (req.query.market !== "IN" && req.query.market !== "US") return res.status(400).json({ error: "Choose IN or US." });
  try { return res.json({ data: await getQuotes(req.query.market) }); } catch (error) { return next(error); }
});
const discoveryLimit = rateLimit({ windowMs: 60000, limit: 60, standardHeaders: "draft-7", legacyHeaders: false });
app.get("/api/market/search", discoveryLimit, async (req, res) => {
  if (!["IN", "US"].includes(req.query.market) || typeof req.query.q !== "string" || !/^[a-zA-Z0-9 .&^-]{2,50}$/.test(req.query.q.trim())) return res.status(400).json({ error: "Invalid search." });
  try { return res.json({ data: await searchStocks(req.query.market, req.query.q.trim()) }); }
  catch { return res.status(503).json({ error: "Market search is unavailable. Try again later." }); }
});
app.get("/api/market/quote", discoveryLimit, async (req, res) => {
  const { market, symbol, exchange } = req.query;
  if (!["IN", "US"].includes(market) || typeof symbol !== "string" || !/^[A-Z0-9.&^-]{1,24}$/i.test(symbol) || typeof exchange !== "string" || !/^[A-Z0-9 ._-]{1,40}$/.test(exchange)) return res.status(400).json({ error: "Invalid market instrument." });
  try { return res.json({ data: await getStockQuote(market, symbol, exchange) }); }
  catch { return res.status(503).json({ error: "Quote unavailable for this instrument." }); }
});
app.get("/api/market/history", discoveryLimit, async (req, res) => {
  const { market, symbol, exchange, range } = req.query;
  if (!["IN", "US"].includes(market) || !["1W", "1M", "3M"].includes(range) || typeof symbol !== "string" || !/^[A-Z0-9.&^-]{1,24}$/i.test(symbol) || typeof exchange !== "string" || !/^[A-Z0-9 ._-]{1,40}$/.test(exchange)) return res.status(400).json({ error: "Invalid market instrument or range." });
  try { return res.json({ data: await getPriceHistory(market, symbol, exchange, range) }); }
  catch { return res.status(503).json({ error: "Price history is unavailable." }); }
});
app.get("/api/portfolio/summary", (_req, res) => res.json({ data: summary }));
app.get("/api/portfolio/holdings", (_req, res) => res.json({ data: holdings }));
app.get("/api/portfolio/positions", (_req, res) => res.json({ data: positions }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false }), authRouter);
app.use("/api/portfolio", rateLimit({ windowMs: 60000, limit: 120, standardHeaders: "draft-7", legacyHeaders: false }), portfolioRouter);
const clientDirectory = fileURLToPath(new URL("../../client/dist/", import.meta.url));
app.use(express.static(clientDirectory, { index: "index.html" }));
app.use((_req, res) => res.status(404).json({ error: "Route not found" }));
app.use((error, req, res, _next) => {
  if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON body" });
  if (error.type === "entity.too.large") return res.status(413).json({ error: "Request body too large" });
  console.error(JSON.stringify({ level: "error", requestId: req.id, event: "request_failed", errorName: error.name }));
  return res.status(500).json({ error: "Internal server error" });
});
