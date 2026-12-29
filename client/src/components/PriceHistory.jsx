import { useEffect, useState } from "react";
import { fetchPriceHistory } from "../api.js";

export default function PriceHistory({ market, stock, format }) {
  const [range, setRange] = useState("1M");
  const [state, setState] = useState({ points: [], status: "loading" });
  useEffect(() => {
    if (stock.source !== "twelve-data") { setState({ points: [], status: "sample" }); return; }
    const controller = new AbortController();
    setState({ points: [], status: "loading" });
    fetchPriceHistory(market, stock, range, controller.signal)
      .then((data) => setState({ points: data.points, status: "ready" }))
      .catch((error) => { if (error.name !== "AbortError") setState({ points: [], status: "unavailable" }); });
    return () => controller.abort();
  }, [market, stock.symbol, stock.exchange, stock.source, range]);
  const points = state.points;
  const low = Math.min(...points.map((p) => p.close));
  const high = Math.max(...points.map((p) => p.close));
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${8 + i / Math.max(points.length - 1, 1) * 284},${90 - (p.close - low) / (high - low || 1) * 76}`).join(" ");
  return <section className="price-history" aria-label="Price history"><div className="history-heading"><b>Closing prices</b><div className="history-ranges">{["1W", "1M", "3M"].map((r) => <button key={r} aria-pressed={range === r} onClick={() => setRange(r)}>{r}</button>)}</div></div>
    {points.length > 1 ? <><svg viewBox="0 0 300 100" role="img" aria-label={`Closing prices from ${format(points[0].close)} to ${format(points.at(-1).close)}`}><path d="M8 90H292" stroke="var(--line)" /><path d={path} fill="none" stroke="var(--blue)" strokeWidth="2.5" strokeLinejoin="round" /></svg><div className="history-dates"><span>{points[0].date}</span><span>{points.at(-1).date}</span></div></> : <p className="history-placeholder">{state.status === "loading" ? "Loading price history…" : state.status === "sample" ? "History requires a market data connection." : "Price history unavailable for this instrument."}</p>}
  </section>;
}
