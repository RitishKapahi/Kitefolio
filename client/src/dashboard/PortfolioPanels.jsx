import { formatMoney } from "./money.js";

export function Performance({ holdings, market }) {
  const currency = (n) => formatMoney(n, market);
  const invested = holdings.reduce((sum, h) => sum + h.average * h.quantity, 0);
  const current = holdings.reduce((sum, h) => sum + h.last * h.quantity, 0);
  const colors = ["#3287c8", "#956dcc", "#e89a54", "#65a995", "#c86e75"];
  let offset = 0;
  const segments = holdings.map((h, index) => {
    const start = offset;
    offset += current ? h.last * h.quantity / current * 100 : 0;
    return `${colors[index % colors.length]} ${start}% ${offset}%`;
  });
  return <div className="performance-grid"><div className="panel"><div className="panel-heading"><div><h2>Portfolio performance</h2><p>Current demo valuation</p></div></div><div className="valuation">{currency(current)} <small className={current >= invested ? "positive" : "negative"}>{currency(current - invested)} P&L</small></div><div className="valuation-bars"><div><span>Invested</span><i style={{ width: `${invested / Math.max(invested, current, 1) * 100}%` }} /></div><div><span>Current value</span><i style={{ width: `${current / Math.max(invested, current, 1) * 100}%` }} /></div></div></div><div className="panel"><h2>Holdings allocation</h2><div className="allocation-chart"><div className="allocation-ring" role="img" aria-label="Portfolio allocation by instrument" style={{ background: segments.length ? `conic-gradient(${segments.join(",")})` : "#e4eaf0" }} /><div className="allocation-key">{holdings.map((h, index) => <div key={h.symbol}><i style={{ background: colors[index % colors.length] }} />{h.symbol}<b>{current ? (h.last * h.quantity / current * 100).toFixed(1) : 0}%</b></div>)}</div></div></div></div>;
}

export function HoldingsTable({ holdings, market }) {
  const currency = (n) => formatMoney(n, market);
  return <div className="table-wrap"><table><thead><tr><th>Instrument</th><th>Qty.</th><th>Average</th><th>Last price</th><th>P&L</th></tr></thead><tbody>{holdings.map((h) => <tr key={h.symbol}><td><b>{h.symbol}</b><small>{h.name}</small></td><td>{h.quantity}</td><td>{currency(h.average)}</td><td>{currency(h.last)}</td><td className={h.last >= h.average ? "positive" : "negative"}>{currency((h.last - h.average) * h.quantity)}</td></tr>)}</tbody></table>{!holdings.length && <p>No holdings yet.</p>}</div>;
}
