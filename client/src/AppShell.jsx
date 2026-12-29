import { useEffect, useState } from "react";
import App from "./App.jsx";
import AccountDialog from "./components/AccountDialog.jsx";
import { authenticate } from "./api.js";

export default function AppShell() {
  const [accountMode, setAccountMode] = useState(null);
  const [user, setUser] = useState(null);
  const [accountNotice, setAccountNotice] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include" }).then((r) => {
      if (!r.ok) throw new Error("Account service unavailable.");
      return r.json();
    }).then((r) => { if (active) setUser(r?.data?.user || null); }).catch(() => {
      if (active) setAccountNotice("Account service is unavailable. Browser demo trading is still available.");
    });
    return () => { active = false; };
  }, []);
  async function logout() {
    await authenticate("logout", {});
    setUser(null);
  }
  return <div className={`app-shell${accountMode ? " account-open" : ""}`}>
    {accountNotice && <p className="form-message error" role="status">{accountNotice}</p>}
    <App onAccount={setAccountMode} user={user} onLogout={logout} />
    {accountMode && <AccountDialog initialMode={accountMode} onClose={() => setAccountMode(null)} onSuccess={(account) => { setUser(account); setAccountMode(null); }} />}
  </div>;
}
