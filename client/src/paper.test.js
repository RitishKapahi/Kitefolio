import { describe, expect, it } from "vitest";
import { executePaperOrder } from "./paper.js";

const stock = { symbol: "ABC", name: "Example", price: 100 };
describe("paper orders", () => {
  it("deducts cash and adds holdings without mutating input", () => {
    const holdings = [{ symbol: "ABC", quantity: 1, average: 80, last: 100 }];
    const result = executePaperOrder({ holdings, cash: 500, stock, side: "buy", quantity: 2 });
    expect(result.cash).toBe(300);
    expect(result.holdings[0].quantity).toBe(3);
    expect(holdings[0].quantity).toBe(1);
  });
  it("rejects overspending and short sales", () => {
    const input = { holdings: [], cash: 50, stock, quantity: 1 };
    expect(() => executePaperOrder({ ...input, side: "buy" })).toThrow(/funds/);
    expect(() => executePaperOrder({ ...input, side: "sell" })).toThrow(/holdings/);
    expect(() => executePaperOrder({ ...input, side: "buy", quantity: 0.5 })).toThrow();
  });
  it("credits cash on sale", () => {
    const result = executePaperOrder({ holdings: [{ ...stock, quantity: 1, average: 90, last: 100 }], cash: 0, stock, side: "sell", quantity: 1 });
    expect(result.cash).toBe(100);
    expect(result.holdings).toEqual([]);
  });
  it("marks remaining shares with the execution quote after a partial sale", () => {
    const result = executePaperOrder({ holdings: [{ ...stock, quantity: 3, average: 90, last: 95 }], cash: 0, stock: { ...stock, price: 110 }, side: "sell", quantity: 1 });
    expect(result.holdings[0].quantity).toBe(2);
    expect(result.holdings[0].last).toBe(110);
  });
});
