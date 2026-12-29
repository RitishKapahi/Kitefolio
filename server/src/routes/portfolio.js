import { Router } from "express";
import { randomUUID } from "node:crypto";
import { executePaperOrder } from "../../../shared/paper.js";
import { PaperPortfolio } from "../models/PaperPortfolio.js";
import { getStockQuote } from "../services/market.js";
import { requireUser } from "../middleware/requireUser.js";

export const portfolioRouter = Router();
portfolioRouter.use(requireUser);

function validMarket(value) { return value === "IN" || value === "US"; }
async function findOrCreate(userId, market) {
  let portfolio = await PaperPortfolio.findOne({ userId, market });
  if (portfolio) return portfolio;
  try {
    portfolio = await PaperPortfolio.create({ userId, market, cash: market === "US" ? 10000 : 100000 });
    return portfolio;
  } catch (error) {
    if (error?.code !== 11000) throw error;
    return PaperPortfolio.findOne({ userId, market });
  }
}

portfolioRouter.get("/:market", async (req, res, next) => {
  if (!validMarket(req.params.market)) return res.status(400).json({ error: "Choose IN or US." });
  try {
    const portfolio = await findOrCreate(req.userId, req.params.market);
    return res.json({ data: { market: portfolio.market, cash: portfolio.cash, holdings: portfolio.holdings, orders: portfolio.orders, version: portfolio.__v } });
  } catch (error) { return next(error); }
});

portfolioRouter.post("/:market/orders", async (req, res, next) => {
  const { symbol, exchange, side, quantity } = req.body || {};
  const idempotencyKey = req.get("idempotency-key");
  if (!validMarket(req.params.market) || typeof symbol !== "string" || !/^[A-Z0-9.&^-]{1,24}$/i.test(symbol) || typeof exchange !== "string" || !/^[A-Z0-9 ._-]{1,40}$/i.test(exchange) || !["buy", "sell"].includes(side) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000 || typeof idempotencyKey !== "string" || !/^[a-zA-Z0-9-]{8,128}$/.test(idempotencyKey)) return res.status(400).json({ error: "Enter a valid paper order." });
  try {
    const market = req.params.market;
    const portfolio = await findOrCreate(req.userId, market);
    if (portfolio.orders.some((order) => order.idempotencyKey === idempotencyKey)) return res.json({ data: { market, cash: portfolio.cash, holdings: portfolio.holdings, orders: portfolio.orders, version: portfolio.__v } });
    const quote = await getStockQuote(market, symbol, exchange);
    if (side === "buy" && !portfolio.holdings.some((holding) => holding.symbol === symbol && holding.exchange === exchange) && portfolio.holdings.length >= 200) return res.status(400).json({ error: "A paper portfolio can hold up to 200 instruments." });
    const result = executePaperOrder({ holdings: portfolio.holdings, cash: portfolio.cash, stock: quote, side, quantity });
    const order = { ...result.order, id: randomUUID(), idempotencyKey, time: new Date() };
    const updated = await PaperPortfolio.findOneAndUpdate(
      { _id: portfolio._id, __v: portfolio.__v },
      { $set: { cash: result.cash, holdings: result.holdings, orders: [order, ...portfolio.orders].slice(0, 500) }, $inc: { __v: 1 } },
      { new: true, runValidators: true },
    );
    if (!updated) return res.status(409).json({ error: "Portfolio changed in another request. Refresh and try again." });
    return res.status(201).json({ data: { market, cash: updated.cash, holdings: updated.holdings, orders: updated.orders, version: updated.__v } });
  } catch (error) {
    if (/Insufficient/.test(error.message)) return res.status(400).json({ error: error.message });
    return next(error);
  }
});

portfolioRouter.post("/:market/funds", async (req, res, next) => {
  const amount = req.body?.amount;
  if (!validMarket(req.params.market) || !Number.isFinite(amount) || amount <= 0 || amount > 10000000 || Math.round(amount * 100) !== amount * 100) return res.status(400).json({ error: "Enter a valid demo funding amount." });
  if (amount !== (req.params.market === "US" ? 1000 : 10000)) return res.status(400).json({ error: "Funding amount is not allowed." });
  try {
    const portfolio = await findOrCreate(req.userId, req.params.market);
    if (portfolio.cash + amount > 1000000000) return res.status(400).json({ error: "Paper funds have reached the supported limit." });
    const updated = await PaperPortfolio.findOneAndUpdate({ _id: portfolio._id, __v: portfolio.__v }, { $inc: { cash: amount, __v: 1 } }, { new: true, runValidators: true });
    if (!updated) return res.status(409).json({ error: "Portfolio changed in another request. Refresh and try again." });
    return res.json({ data: { market: updated.market, cash: updated.cash, holdings: updated.holdings, orders: updated.orders, version: updated.__v } });
  } catch (error) { return next(error); }
});
