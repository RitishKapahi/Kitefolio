import { describe, expect, it } from "vitest";
import { ordersCsv, sessionPositions } from "./activity.js";

describe("paper activity", () => {
  const orders = [
    { symbol: "INFY", side: "buy", quantity: 3, price: 100, time: "2026-06-01T05:00:00Z" },
    { symbol: "INFY", side: "sell", quantity: 1, price: 110, time: "2026-06-01T06:00:00Z" },
    { symbol: "TCS", side: "buy", quantity: 1, price: 200, time: "2026-05-31T05:00:00Z" },
  ];
  it("groups only the selected market's current calendar day", () => {
    expect(sessionPositions(orders, "IN", new Date("2026-06-01T07:00:00Z"))).toEqual([{ symbol: "INFY", net: 2, buys: 3, sells: 1, turnover: 410 }]);
  });
  it("exports the filtered order records", () => {
    expect(ordersCsv(orders.slice(0, 1))).toContain('"INFY","buy","3","100","Filled"');
    expect(ordersCsv(orders.slice(0, 1))).not.toContain("TCS");
  });
});
