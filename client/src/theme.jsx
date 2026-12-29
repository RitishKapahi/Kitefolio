import { createContext, useContext, useEffect, useLayoutEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const ThemeContext = createContext(null);
const key = "kitefolio-theme";
function savedTheme() {
  try { const value = localStorage.getItem(key); return value === "dark" || value === "light" ? value : null; } catch { return null; }
}
function systemTheme() { return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light"; }

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(savedTheme);
  const [system, setSystem] = useState(systemTheme);
  const theme = preference || system;
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.style.colorScheme = theme; }, [theme]);
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const change = () => setSystem(systemTheme());
    const storage = (event) => { if (event.key === key || event.key === null) setPreference(savedTheme()); };
    media?.addEventListener("change", change);
    window.addEventListener("storage", storage);
    return () => { media?.removeEventListener("change", change); window.removeEventListener("storage", storage); };
  }, []);
  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setPreference(next);
    try { localStorage.setItem(key, next); } catch { /* Keep the current session usable. */ }
  }
  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export function ThemeToggle() {
  const { theme, toggle } = useContext(ThemeContext);
  return <button type="button" className="theme-toggle" onClick={toggle} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
    {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
  </button>;
}
