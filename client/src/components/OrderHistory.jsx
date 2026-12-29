import { useState } from "react";
import { ordersCsv } from "../activity.js";

export default function OrderHistory({ orders, format }) {
  const [query, setQuery] = useState("");
  const [side, setSide] = useState("all");
  const filtered = orders.filter((o) => o.symbol.toLowerCase().includes(query.toLowerCase()) && (side === "all" || o.side === side));
  function download() {
    const url = URL.createObjectURL(new Blob([ordersCsv(filtered)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "kitefolio-paper-orders.csv"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className="panel"><div className="panel-heading"><div><h2>Paper order history</h2><p>{filtered.length} matching orders</p></div><button className="outline-button" disabled={!filtered.length} onClick={download}>Export CSV</button></div>
    <div className="history-filters"><input aria-label="Filter orders by symbol" placeholder="Filter by symbol" value={query} onChange={(e) => setQuery(e.target.value)} /><select aria-label="Filter order side" value={side} onChange={(e) => setSide(e.target.value)}><option value="all">All sides</option><option value="buy">Buy</option><option value="sell">Sell</option></select></div>
    {!filtered.length ? <p>{orders.length ? "No orders match your filters." : "No paper orders yet. Select a stock to create one."}</p> : <div className="order-list">{filtered.map((o) => <div className="position-row" key={o.id}><b>{o.symbol}</b><span className={o.side === "buy" ? "positive" : "negative"}>{o.side.toUpperCase()}</span><span>{o.quantity} × {format(o.price)}</span><time dateTime={o.time}>{new Date(o.time).toLocaleString()}</time><span>Filled</span></div>)}</div>}
  </section>;
}
