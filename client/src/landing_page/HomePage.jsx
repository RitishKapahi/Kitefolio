import { ArrowRight, BarChart3, Clock3, Play, ShieldCheck, TrendingUp } from "lucide-react";
import PublicLayout, { Logo } from "./PublicLayout.jsx";

export default function HomePage({ onOpenDashboard, onAccount }) {
  return <PublicLayout onAccount={onAccount}>
    <main>
      <section className="hero page-width">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> A calmer way to invest</p>
          <h1>Invest in everything.<br /><em>Understand</em> every move.</h1>
          <p className="hero-text">A focused learning workspace for exploring Indian and US equities, building a paper portfolio, and practising simulated orders.</p>
          <div className="hero-actions"><button className="primary-button" onClick={onOpenDashboard}>Explore the dashboard <ArrowRight size={17} /></button><button className="text-button" onClick={() => document.getElementById("product")?.scrollIntoView({ behavior: "smooth" })}>See how it works <Play size={15} /></button></div>
          <div className="trust-row"><ShieldCheck size={18} /><span>Educational simulator</span><span className="trust-divider" /><Clock3 size={18} /><span>Provider data when configured</span></div>
        </div>
        <div className="hero-art" aria-label="Dashboard preview">
          <div className="float-card top-card"><span>Portfolio value</span><strong>₹ 1,42,680</strong><small>+8.42% all time</small></div>
          <div className="dashboard-preview"><div className="preview-sidebar"><Logo light /><div className="preview-nav active">⌂ <span>Dashboard</span></div><div className="preview-nav">◈ <span>Holdings</span></div><div className="preview-nav">▣ <span>Orders</span></div><div className="preview-nav">◌ <span>Funds</span></div></div><div className="preview-main"><div className="preview-top"><span>Overview</span><span className="preview-avatar">R</span></div><div className="preview-grid"><div className="preview-stat"><span>Equity</span><b>₹ 1.42L</b><small>+5.20%</small></div><div className="preview-stat"><span>Available margin</span><b>₹ 72.5K</b><small>Ready to invest</small></div></div><div className="preview-chart"><div className="chart-heading"><span>Portfolio performance</span><b>+₹ 11,240</b></div><svg viewBox="0 0 410 130" role="img" aria-label="Portfolio trending upward"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#4aa8f0" stopOpacity=".32" /><stop offset="1" stopColor="#4aa8f0" stopOpacity="0" /></linearGradient></defs><path d="M0 108 C38 95 48 102 72 82 S105 88 128 70 S168 77 188 56 S229 62 250 40 S290 49 313 33 S353 37 410 8 L410 130 L0 130Z" fill="url(#area)" /><path d="M0 108 C38 95 48 102 72 82 S105 88 128 70 S168 77 188 56 S229 62 250 40 S290 49 313 33 S353 37 410 8" fill="none" stroke="#3287c8" strokeWidth="3" /></svg></div></div></div>
          <div className="float-card bottom-card"><TrendingUp size={18} /><div><strong>+ ₹ 11,240</strong><span>this month</span></div></div>
        </div>
      </section>
      <section className="proof-strip"><div className="page-width proof-inner"><span>Explore the workspace</span><div><b>2 markets</b><b>Paper orders</b><b>Local portfolios</b></div></div></section>
      <section className="feature-section page-width" id="product"><div className="section-intro"><p className="eyebrow">A better investing experience</p><h2>Everything in one clear view.</h2><p>From your first watchlist to your long-term holdings, Kitefolio keeps your portfolio understandable at a glance.</p></div><div className="feature-grid"><article><div className="feature-icon blue"><BarChart3 size={21} /></div><h3>See the bigger picture</h3><p>Track performance, allocation and progress with visual summaries that are easy to read.</p></article><article><div className="feature-icon warm">↗</div><h3>Move with confidence</h3><p>Build watchlists and compare the details that matter before you make a decision.</p></article><article><div className="feature-icon green">₹</div><h3>Know your numbers</h3><p>Clear pricing, simple funds and transparent portfolio metrics—always in context.</p></article></div></section>
      <section className="cta-section" id="pricing"><div className="page-width cta-inner"><div><p className="eyebrow">Free educational demo</p><h2>Start with a clearer view.</h2><p>Paper trading is free. No real money or brokerage charges.</p></div><button className="primary-button" onClick={onOpenDashboard}>Open demo workspace <ArrowRight size={17} /></button></div></section>
      <section className="feature-section page-width" id="about"><div className="section-intro"><p className="eyebrow">About Kitefolio</p><h2>Practice without placing real trades.</h2><p>Inspired by the supplied trading-workspace references, Kitefolio brings watchlists, portfolio summaries and simulated orders into a learning project. Quotes depend on the configured provider; sample values are labelled. Signed-in paper portfolios sync through the app server.</p></div></section>
      <section className="cta-section" id="support"><div className="page-width"><h2>Help centre</h2><p>Open the dashboard, search the watchlist and select a stock to practice a buy or sell. Review completed orders under Orders. Account access requires a configured database.</p></div></section>
      <section className="feature-section page-width"><div className="section-intro"><p className="eyebrow">Education</p><h2>Learn the workspace.</h2><p>Understand holdings, average cost and paper orders with the learning centre.</p></div><div className="hero-actions"><a className="outline-button" href="#/education">Visit learning centre <ArrowRight size={15} /></a></div></section>
    </main>
  </PublicLayout>;
}
