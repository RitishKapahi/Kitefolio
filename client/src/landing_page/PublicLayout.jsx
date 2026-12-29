import { useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { ThemeToggle } from "../theme.jsx";

export function Logo({ light = false }) {
  return <div className={`logo ${light ? "logo-light" : ""}`}><span className="kite-mark" />KITEFOLIO</div>;
}

export default function PublicLayout({ children, onAccount }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return <div className="marketing-page"><header className="marketing-nav page-width">
    <a href="#/" aria-label="Kitefolio home" onClick={() => setMenuOpen(false)}><Logo /></a>
    <div className="marketing-controls"><ThemeToggle /><button className="mobile-menu" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button></div>
    <nav className={menuOpen ? "nav-links open" : "nav-links"} aria-label="Primary navigation" onClick={() => setMenuOpen(false)}>
      <a href="#/about">About</a><a href="#/products">Products</a><a href="#/pricing">Pricing</a><a href="#/support">Support</a>
      <button className="nav-login" onClick={() => onAccount("login")}>Log in</button><button className="nav-signup" onClick={() => onAccount("register")}>Sign up <ArrowRight size={16} /></button>
    </nav></header>{children}
    <footer className="footer page-width"><a href="#/"><Logo /></a><span>Educational trading simulation.</span><a href="#/education">Learning centre</a><a href="#/support">Help centre</a><span>© 2026 Kitefolio</span></footer>
  </div>;
}
