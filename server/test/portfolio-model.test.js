import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { PaperPortfolio } from "../src/models/PaperPortfolio.js";

test("portfolio schema constrains market and persisted order fields", async () => {
  const portfolio = new PaperPortfolio({
    userId: new mongoose.Types.ObjectId(),
    market: "IN",
    cash: 50000,
    holdings: [{ symbol: "INFY", name: "Infosys", exchange: "NSE", source: "demo", quantity: 2, average: 100, last: 100 }],
    orders: [{ id: "order-1", idempotencyKey: "retry-key-123", symbol: "INFY", name: "Infosys", exchange: "NSE", source: "demo", side: "buy", quantity: 2, price: 100, time: new Date() }],
  });
  await assert.doesNotReject(portfolio.validate());
  portfolio.market = "OTHER";
  await assert.rejects(portfolio.validate());
});

test("portfolio schema rejects excessive holdings", async () => {
  const portfolio = new PaperPortfolio({ userId: new mongoose.Types.ObjectId(), market: "US", holdings: Array.from({ length: 201 }, (_, index) => ({ symbol: `S${index}`, name: "Sample", exchange: "NASDAQ", source: "demo", quantity: 1, average: 1, last: 1 })) });
  await assert.rejects(portfolio.validate());
});
