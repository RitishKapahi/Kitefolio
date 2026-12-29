export function sessionPositions(orders, market, now = new Date()) {
  const day = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: market === "US" ? "America/New_York" : "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const today = day(now);
  const positions = new Map();
  for (const order of orders) {
    const date = new Date(order.time);
    if (Number.isNaN(date.getTime()) || day(date) !== today) continue;
    const row = positions.get(order.symbol) || { symbol: order.symbol, net: 0, buys: 0, sells: 0, turnover: 0 };
    row.net += order.side === "buy" ? order.quantity : -order.quantity;
    row[order.side === "buy" ? "buys" : "sells"] += order.quantity;
    row.turnover += order.quantity * order.price;
    positions.set(order.symbol, row);
  }
  return [...positions.values()];
}

export function ordersCsv(orders) {
  const cell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  return [["Time", "Symbol", "Side", "Quantity", "Price", "Status"], ...orders.map((o) => [o.time, o.symbol, o.side, o.quantity, o.price, "Filled"])].map((row) => row.map(cell).join(",")).join("\r\n");
}
