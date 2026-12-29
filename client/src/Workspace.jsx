import { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, Wallet, Layers, ListOrdered, LayoutDashboard, Menu, UserRound, X } from "lucide-react";
import { loadDashboard, loadQuotes, fetchStockQuote, loadPaperPortfolio, submitPaperOrder, addPaperFundsRequest } from "./api.js";
import { executePaperOrder } from "./paper.js";
import { ThemeToggle } from "./theme.jsx";
import StockSearch from "./components/StockSearch.jsx";
import { Performance, HoldingsTable } from "./dashboard/PortfolioPanels.jsx";
import { formatMoney } from "./dashboard/money.js";
import WorkspaceSidebar from "./dashboard/WorkspaceSidebar.jsx";
import PriceHistory from "./components/PriceHistory.jsx";
import OrderHistory from "./components/OrderHistory.jsx";
import { sessionPositions } from "./activity.js";

const tabs = [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }, { id: "trade", label: "Paper trading", icon: BarChart3 }, { id: "orders", label: "Orders", icon: ListOrdered }, { id: "holdings", label: "Holdings", icon: Layers }, { id: "positions", label: "Positions", icon: BarChart3 }, { id: "funds", label: "Funds", icon: Wallet }];
function readPaper(market) {
  const storageKey = market === "US" ? "kitefolio-paper-us-v1" : "kitefolio-paper-v1";
  try { const value = JSON.parse(localStorage.getItem(storageKey)); return value && Number.isFinite(value.cash) && value.cash >= 0 && Array.isArray(value.orders) && Array.isArray(value.holdings) ? value : null; } catch { return null; }
}
function readWatchlist(market) {
  try { const saved = JSON.parse(localStorage.getItem(`kitefolio-watch-${market}`)); return Array.isArray(saved) ? saved.filter((s) => s?.symbol && s?.exchange && Number.isFinite(s.price)).slice(0, 30) : []; } catch { return []; }
}


export default function Workspace(props) {
  const [market, setMarket] = useState("IN");
  return <MarketWorkspace key={market} {...props} market={market} setMarket={setMarket} />;
}

function MarketWorkspace({ onBack, onAccount, user, onLogout, market, setMarket }) {
  const currency = (n) => formatMoney(n, market);
  const storageKey = market === "US" ? "kitefolio-paper-us-v1" : "kitefolio-paper-v1";
  const [data, setData] = useState(null);
  const [paper, setPaper] = useState(() => readPaper(market));
  const [portfolioReady, setPortfolioReady] = useState(!user);
  const [custom, setCustom] = useState(() => readWatchlist(market));
  const [quotes, setQuotes] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [funding, setFunding] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const orderDialog = useRef(null);
  const submittingRef = useRef(false);
  submittingRef.current = submitting;
  const [side, setSide] = useState("buy");
  const [quantity, setQuantity] = useState("1");
  const [orderRequestId, setOrderRequestId] = useState("");
  const [message, setMessage] = useState("");
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    let active = true;
    if (!user) {
      setPaper(readPaper(market));
      setPortfolioReady(true);
      return () => { active = false; };
    }
    setPortfolioReady(false);
    loadPaperPortfolio(market).then((saved) => {
      if (active) { setPaper(saved); setPortfolioReady(true); }
    }).catch((error) => {
      if (active) { setPaper({ cash: market === "US" ? 10000 : 100000, holdings: [], orders: [] }); setMessage(`Saved portfolio unavailable: ${error.message}`); setPortfolioReady(true); }
    });
    return () => { active = false; };
  }, [user?.id, market]);
  useEffect(() => {
    if (!selected?.symbol) return;
    const previous = document.activeElement;
    const dialog = orderDialog.current;
    dialog?.querySelector("input[type=number]")?.focus();
    function keydown(event) {
      if (event.key === "Escape" && !submittingRef.current) { setSelected(null); setMessage(""); }
      if (event.key !== "Tab" || !dialog) return;
      const controls = [...dialog.querySelectorAll("button:not(:disabled), input:not(:disabled), a[href]")];
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1)?.focus(); }
      else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0]?.focus(); }
    }
    document.addEventListener("keydown", keydown);
    return () => { document.removeEventListener("keydown", keydown); previous?.focus?.(); };
  }, [selected?.symbol]);
  useEffect(() => {
    let active = true;
    Promise.all([loadDashboard(), loadQuotes(market)]).then(([dashboard, quotes]) => { if (active) { setData(dashboard); setQuotes(quotes); } });
    return () => { active = false; };
  }, [market]);
  async function refreshQuotes() {
    setRefreshing(true);
    try {
      setQuotes(await loadQuotes(market));
      setCustom((await Promise.all(custom.map((s) => fetchStockQuote(market, s).catch(() => s)))));
    } finally { setRefreshing(false); }
  }
  async function addPaperFunds() {
    if (funding) return;
    const amount = market === "US" ? 1000 : 10000;
    setFunding(true);
    try {
      if (user) setPaper(await addPaperFundsRequest(market, amount));
      else setPaper({ cash: Math.round((cash + amount) * 100) / 100, holdings, orders: paper?.orders || [] });
      setMessage(`${currency(amount)} added to paper funds.`);
    } catch (error) { setMessage(error.message); }
    finally { setFunding(false); }
  }
  useEffect(() => {
    if (!quotes || quotes.mode === "demo") return;
    const timer = setInterval(() => { if (!document.hidden) loadQuotes(market).then(setQuotes); }, 60000);
    return () => clearInterval(timer);
  }, [market, quotes?.mode]);
  useEffect(() => {
    if (!selected || selected.source !== "twelve-data") return;
    const timer = setInterval(() => {
      if (!document.hidden) fetchStockQuote(market, selected).then((quote) => setSelected((current) => current?.symbol === quote.symbol ? quote : current)).catch(() => {});
    }, 60000);
    return () => clearInterval(timer);
  }, [market, selected?.symbol, selected?.exchange, selected?.source]);
  useEffect(() => {
    if (!custom.length) return;
    const timer = setInterval(() => {
      if (!document.hidden) Promise.all(custom.map((s) => fetchStockQuote(market, s).catch(() => s))).then(setCustom);
    }, 60000);
    return () => clearInterval(timer);
  }, [market, custom]);
  useEffect(() => { if (!user && paper) { try { localStorage.setItem(storageKey, JSON.stringify(paper)); } catch { setMessage("Browser storage is unavailable. Changes will last this session."); } } }, [paper, storageKey, user?.id]);
  useEffect(() => { try { localStorage.setItem(`kitefolio-watch-${market}`, JSON.stringify(custom)); } catch { /* Storage may be unavailable. */ } }, [custom, market]);
  const baseHoldings = paper?.holdings || (market === "IN" ? data?.holdings : []) || [];
  const holdings = baseHoldings.map((h) => ({ ...h, last: [...(quotes?.quotes || []), ...custom].find((q) => q.symbol === h.symbol)?.price ?? h.last }));
  const cash = paper?.cash ?? (market === "US" ? 10000 : data?.summary.availableMargin ?? 0);
  const value = useMemo(() => holdings.reduce((s, h) => s + h.last * h.quantity, 0), [holdings]);
  async function placeOrder(event) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      let executionQuote = selected;
      if (selected?.source === "twelve-data") {
        executionQuote = await fetchStockQuote(market, selected);
        if (executionQuote.price !== selected.price) {
          setSelected(executionQuote); setMessage("Price updated. Review the new estimate and confirm again."); return;
        }
      }
      if (user) {
        const saved = await submitPaperOrder(market, { symbol: executionQuote.symbol, exchange: executionQuote.exchange, side, quantity: Number(quantity) }, orderRequestId);
        setPaper(saved);
      } else {
        const result = executePaperOrder({ holdings, cash, stock: executionQuote, side, quantity });
        const order = { ...result.order, id: crypto.randomUUID(), time: new Date().toISOString() };
        setPaper({ cash: result.cash, holdings: result.holdings, orders: [order, ...(paper?.orders || [])].slice(0, 500) });
      }
      setSelected(null); setMessage("Paper order completed.");
    } catch (error) { setMessage(error.message); }
    finally { setSubmitting(false); }
  }
  if (!data || !quotes || !portfolioReady) return <div className="loading-screen">Loading workspace…</div>;
  const watch = [...quotes.quotes, ...custom.filter((s) => !quotes.quotes.some((q) => q.symbol === s.symbol && q.exchange === s.exchange))];
  const filtered = watch.filter((s) => `${s.symbol} ${s.name}`.toLowerCase().includes(query.toLowerCase()));
  const openOrder = (stock) => { setSelected(stock); setQuantity("1"); setSide("buy"); setOrderRequestId(crypto.randomUUID()); setMessage(""); };
  function selectStock(stock) {
    setCustom((current) => [...current.filter((s) => !(s.symbol === stock.symbol && s.exchange === stock.exchange)), stock].slice(-30));
    setQuery(""); openOrder(stock);
  }
  return <div className="dashboard-app"><header className="app-header"><div className="app-brand"><button className="mobile-menu app-menu" aria-label="Toggle navigation" onClick={() => setMenu(!menu)}><Menu size={20} /></button><b className="logo"><span className="kite-mark" />KITEFOLIO</b></div><div className="app-header-right"><ThemeToggle /><div className="market-switch" aria-label="Market"><button aria-pressed={market === "IN"} onClick={() => setMarket("IN")}>India</button><button aria-pressed={market === "US"} onClick={() => setMarket("US")}>US</button></div><button className="outline-button" onClick={() => user ? onLogout().catch(() => setMessage("Logout failed.")) : onAccount("login")}><UserRound size={16} />{user?.name || "Log in"}{user && " · Log out"}</button></div></header>
    <div className="dashboard-layout"><WorkspaceSidebar tabs={tabs} tab={tab} open={menu} onBack={onBack} onTab={(id) => { setTab(id); setMenu(false); }} />
    <main className="workspace" key={tab}><div className="workspace-heading"><div><p className="eyebrow">{user ? "Account-synced paper portfolio" : "Browser-only demo workspace"}</p><h1>{tabs.find((t) => t.id === tab)?.label}</h1></div></div>
    {message && <p role="status" className="form-message success">{message}</p>}
    {tab === "dashboard" && <><section className="metric-grid">{[["Portfolio value", value], ["Available funds", cash], ["Total equity", value + cash]].map(([label, amount]) => <div className="metric" key={label}><span>{label}</span><strong>{currency(amount)}</strong><small>Demo portfolio</small></div>)}<div className="metric"><span>Holdings</span><strong>{holdings.length}</strong><small>In portfolio</small></div></section><Performance holdings={holdings} market={market} /><section className="panel holdings-panel"><div className="panel-heading"><h2>Holdings</h2><button className="outline-button" onClick={() => setTab("holdings")}>View all</button></div><HoldingsTable holdings={holdings} market={market} /></section></>}
    {tab === "trade" && <section className="panel"><h2>Place a paper order</h2><p>Choose an instrument to simulate a buy or sell. Available cash {currency(cash)}.</p><div className="trade-grid">{quotes.quotes.map((stock) => <button className="trade-tile" key={stock.symbol} onClick={() => openOrder(stock)}><b>{stock.symbol}</b><span>{stock.name}</span><strong>{currency(stock.price)}</strong><small>Trade · {stock.source === "demo" ? "Sample price" : "Provider data · may be delayed"}</small></button>)}</div></section>}
    {tab === "holdings" && <section className="panel"><h2>Long-term holdings</h2><HoldingsTable holdings={holdings} market={market} /></section>}
    {tab === "positions" && <section className="panel"><h2>Today's paper activity</h2><p>Net quantities and turnover from today's simulated orders in the selected market.</p>{sessionPositions(paper?.orders || [], market).length ? sessionPositions(paper?.orders || [], market).map((p) => <div className="position-row" key={p.symbol}><b>{p.symbol}</b><span>Net {p.net}</span><span>Buy {p.buys} · Sell {p.sells}</span><span>{currency(p.turnover)} turnover</span></div>) : <p>No paper activity today. Place an order to see it here.</p>}</section>}
    {tab === "orders" && <OrderHistory orders={paper?.orders || []} format={currency} />}
    {tab === "funds" && <section className="panel"><h2>Paper funds</h2><div className="valuation">{currency(cash)}</div><p>Available demo cash. Paper orders adjust this balance automatically.</p><button className="primary-button" disabled={funding} onClick={addPaperFunds}>{funding ? "Adding funds…" : `Add ${currency(market === "US" ? 1000 : 10000)} demo funds`}</button></section>}
    </main><aside className="watchlist"><div className="watchlist-heading"><h2>Watchlist · {market === "IN" ? "India" : "US"}</h2><button className="outline-button" disabled={refreshing} onClick={refreshQuotes}>{refreshing ? "…" : "Refresh"}</button></div><p className="quote-note">{quotes.mode === "demo" ? "Sample prices · demo feed" : quotes.mode === "mixed" ? "Mixed feed · some prices are samples" : "Provider quotes · may be delayed · refreshed about every minute"}</p>{quotes.quotes.find((q) => q.timestamp)?.timestamp && <p className="quote-note">Latest provider time: {new Date(quotes.quotes.find((q) => q.timestamp).timestamp).toLocaleString()}</p>}<StockSearch market={market} query={query} setQuery={setQuery} onSelect={selectStock} /><div className="watch-items">{query.trim().length < 2 && filtered.map((s) => <button className="watch-item" key={s.symbol} onClick={() => openOrder(s)}><div><b>{s.symbol}</b><span>{s.name}</span></div><div className="watch-price"><small className={s.change >= 0 ? "positive" : "negative"}>{s.change.toFixed(2)}%</small><b>{currency(s.price)}</b><small className="trade-label">{s.source === "demo" ? "Sample" : "Provider · may be delayed"}</small></div></button>)}{!filtered.length && <p>No matching stocks.</p>}</div>{custom.length > 0 && <details className="saved-stocks"><summary>Manage saved stocks</summary>{custom.map((s) => <div className="position-row" key={`${s.symbol}:${s.exchange}`}><span>{s.symbol}</span><button className="outline-button" onClick={() => setCustom((items) => items.filter((item) => item.symbol !== s.symbol || item.exchange !== s.exchange))}>Remove</button></div>)}</details>}</aside></div>
    {selected && <div className="dialog-backdrop"><section ref={orderDialog} className="account-dialog" role="dialog" aria-modal="true" aria-labelledby="order-title"><button className="dialog-close" disabled={submitting} aria-label="Close order" onClick={() => { setSelected(null); setMessage(""); }}><X size={18} /></button><p className="eyebrow">Paper order</p><h2 id="order-title">{selected.symbol}</h2><p>{currency(selected.price)} · {selected.source === "demo" ? "sample price" : "provider quote · may be delayed"}</p><PriceHistory market={market} stock={selected} format={currency} /><form onSubmit={placeOrder}><fieldset className="side-picker"><legend>Order side</legend>{["buy", "sell"].map((option) => <label key={option} className={side === option ? `chosen ${option}` : ""}><input type="radio" name="side" value={option} checked={side === option} onChange={() => setSide(option)} />{option === "buy" ? "Buy" : "Sell"}</label>)}</fieldset><label>Quantity<input type="number" min="1" max="100000" step="1" required value={quantity} onChange={(e) => setQuantity(e.target.value)} /></label><p>Estimated value {currency(selected.price * Number(quantity || 0))}</p>{message && <p role="alert" className="form-message error">{message}</p>}<button disabled={submitting} className="primary-button dialog-submit">Confirm paper {side}</button></form></section></div>}
  </div>;
}
