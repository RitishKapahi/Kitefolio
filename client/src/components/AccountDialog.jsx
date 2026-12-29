import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { authenticate } from "../api";

export default function AccountDialog({ onClose, onSuccess, initialMode = "login" }) {
  const [mode, setMode] = useState(initialMode);
  const dialogRef = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    dialogRef.current?.querySelector("input")?.focus();
    function keydown(event) {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab") return;
      const elements = [...dialogRef.current.querySelectorAll("button:not(:disabled), input:not(:disabled)")];
      if (event.shiftKey && document.activeElement === elements[0]) { event.preventDefault(); elements.at(-1)?.focus(); }
      else if (!event.shiftKey && document.activeElement === elements.at(-1)) { event.preventDefault(); elements[0]?.focus(); }
    }
    document.addEventListener("keydown", keydown);
    return () => { document.removeEventListener("keydown", keydown); previous?.focus?.(); };
  }, [onClose]);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [status, setStatus] = useState({ loading: false, error: "", success: "" });
  useEffect(() => {
    if (!status.success) return undefined;
    const timer = window.setTimeout(onClose, 1800);
    return () => window.clearTimeout(timer);
  }, [status.success, onClose]);
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  async function submit(event) {
    event.preventDefault(); setStatus({ loading: true, error: "", success: "" });
    try {
      const account = await authenticate(mode === "login" ? "login" : "register", form);
      if (account?.registrationReceived) setStatus({ loading: false, error: "", success: account.message });
      else onSuccess(account);
    }
    catch (error) { setStatus({ loading: false, error: error.message, success: "" }); }
  }
  return <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section ref={dialogRef} className="account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title"><button className="dialog-close" aria-label="Close account dialog" onClick={onClose}><X size={18} /></button><p className="eyebrow">Kitefolio account</p><h2 id="account-title">{mode === "login" ? "Welcome back" : "Create your account"}</h2><p className="dialog-copy">Account sync is optional. The demo workspace remains available without persistence.</p><div className="dialog-tabs"><button className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setStatus({ loading: false, error: "", success: "" }); }}>Log in</button><button className={mode === "register" ? "active" : ""} onClick={() => { setMode("register"); setStatus({ loading: false, error: "", success: "" }); }}>Sign up</button></div><form onSubmit={submit}>{mode === "register" && <label>Name<input required minLength="2" maxLength="80" value={form.name} onChange={update("name")} autoComplete="name" /></label>}<label>Email<input required type="email" value={form.email} onChange={update("email")} autoComplete="email" /></label><label>Password<input required type="password" minLength="8" maxLength="72" value={form.password} onChange={update("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>{status.error && <p className="form-message error" role="alert">{status.error}</p>}{status.success && <p className="form-message success" role="status">{status.success}</p>}<button className="primary-button dialog-submit" disabled={status.loading}>{status.loading ? "Working…" : mode === "login" ? "Log in" : "Create account"}</button></form></section></div>;
}
