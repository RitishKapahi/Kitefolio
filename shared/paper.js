export function executePaperOrder({ holdings, cash, stock, side, quantity }) {
  const qty = Number(quantity);
  if (!stock || typeof stock.symbol !== "string" || !Number.isFinite(stock.price) || stock.price <= 0 || !Number.isSafeInteger(qty) || qty < 1 || qty > 100000 || !["buy", "sell"].includes(side)) throw new Error("Enter a valid paper order.");
  const cost = Math.round(stock.price * qty * 100) / 100;
  if (!Number.isFinite(cost) || cost > Number.MAX_SAFE_INTEGER / 100) throw new Error("Order value is outside the supported range.");
  const next = holdings.map((h) => ({ ...h }));
  const index = next.findIndex((h) => h.symbol === stock.symbol && (!h.exchange || !stock.exchange || h.exchange === stock.exchange));
  if (side === "buy") {
    if (cost > cash) throw new Error("Insufficient demo funds.");
    if (index < 0) next.push({ symbol: stock.symbol, name: stock.name, exchange: stock.exchange, source: stock.source, quantity: qty, average: stock.price, last: stock.price });
    else { const h = next[index]; h.average = (h.average * h.quantity + cost) / (h.quantity + qty); h.quantity += qty; h.last = stock.price; h.source = stock.source; }
  } else {
    if (index < 0 || next[index].quantity < qty) throw new Error("Insufficient holdings to sell.");
    next[index].quantity -= qty; next[index].last = stock.price; next[index].source = stock.source;
  }
  return { holdings: next.filter((h) => h.quantity > 0), cash: Math.round((cash + (side === "buy" ? -cost : cost)) * 100) / 100, order: { symbol: stock.symbol, name: stock.name, exchange: stock.exchange, side, quantity: qty, price: stock.price, source: stock.source } };
}
