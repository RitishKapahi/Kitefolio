import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { fetchStockQuote, searchMarket } from "../api.js";

export default function StockSearch({ market, query, setQuery, onSelect }) {
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState("");
  useEffect(() => {
    setResults([]); setStatus("");
    if (query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setStatus("Searching…");
      searchMarket(market, query.trim(), controller.signal).then((data) => {
        setResults(data.results);
        setStatus(data.mode === "demo" ? "Sample catalog only" : data.results.length ? "Provider catalog" : "No matching stocks.");
      }).catch((error) => { if (error.name !== "AbortError") setStatus("Market search unavailable."); });
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [market, query]);
  async function select(stock) {
    setLoading(`${stock.symbol}:${stock.exchange}`);
    try {
      const quote = await fetchStockQuote(market, stock);
      onSelect(quote);
    } catch (error) { setStatus(error.message); }
    finally { setLoading(""); }
  }
  return <><div className="search-field"><Search size={16} /><input aria-label="Search stocks" placeholder="Search stocks" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
    {query.trim().length >= 2 && <div className="stock-results" aria-live="polite"><p className="quote-note">{status}</p>{results.map((stock) => <button className="watch-item" key={`${stock.symbol}:${stock.exchange}`} disabled={Boolean(loading)} onClick={() => select(stock)}><div><b>{stock.symbol}</b><span>{stock.name}</span></div><small>{loading === `${stock.symbol}:${stock.exchange}` ? "Loading…" : stock.exchange}</small></button>)}</div>}
  </>;
}
