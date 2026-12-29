import { ArrowRight } from "lucide-react";
import PublicLayout from "./PublicLayout.jsx";

const pages = {
  about: { title: "About Kitefolio", intro: "An independent workspace for learning how paper portfolios work.", sections: [["Our purpose", "Inspired by the supplied trading-dashboard references, Kitefolio lets people explore Indian and US equities and practise simulated orders without moving real money."], ["How data works", "Prices come from Twelve Data when configured. Otherwise the workspace displays labelled sample prices. Provider prices may be delayed and are refreshed periodically."]] },
  products: { title: "Products", intro: "Tools for exploring a paper portfolio.", sections: [["Market watch", "Search Indian and US stocks, save instruments and review available daily closing prices."], ["Paper trading", "Simulate buys and sells with separate INR and USD balances."], ["Portfolio", "Review holdings, daily activity, available funds and downloadable order history."]] },
  pricing: { title: "Pricing", intro: "The educational workspace is free to explore.", sections: [["Paper trading · Free", "Simulated orders use demo funds. There are no real brokerage charges or payments in Kitefolio."], ["Market data", "Live data availability depends on the operator's provider subscription and exchange permissions."]] },
  support: { title: "Help centre", intro: "Find answers to common workspace questions.", sections: [["How do I place an order?", "Open the workspace, select a stock, choose Buy or Sell and enter a quantity. Confirm to update the paper portfolio."], ["Where is my portfolio saved?", "Anonymous demo portfolios stay in this browser. Signed-in paper portfolios are saved to the configured account database."], ["Why do I see sample prices?", "Sample prices appear when a market-data connection is unavailable or the provider cannot supply a quote."]] },
  education: { title: "Learning centre", intro: "A short guide to the terms used in the workspace.", sections: [["Holdings", "Shares remaining in your paper portfolio after simulated purchases and sales."], ["Average cost", "The weighted average purchase price of the shares held."], ["Unrealised P&L", "The difference between the current valuation and the cost of shares still held."]] },
};

export default function PublicPage({ route, onAccount, onOpenDashboard }) {
  const page = pages[route] || { title: "Page not found", intro: "This page is unavailable.", sections: [] };
  return <PublicLayout onAccount={onAccount}><main className="feature-section page-width public-content"><div className="section-intro"><p className="eyebrow">Kitefolio</p><h1>{page.title}</h1><p>{page.intro}</p></div>
    <div className="feature-grid">{page.sections.map(([title, copy]) => <article key={title}><h2>{title}</h2><p>{copy}</p></article>)}</div>
    <div className="hero-actions"><button className="primary-button" onClick={onOpenDashboard}>Open workspace <ArrowRight size={16} /></button><a className="outline-button" href="#/">Home</a></div>
  </main></PublicLayout>;
}
