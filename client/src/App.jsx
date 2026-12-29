import { lazy, Suspense, useEffect, useState } from "react";
import HomePage from "./landing_page/HomePage.jsx";
import PublicPage from "./landing_page/PublicPage.jsx";

const Workspace = lazy(() => import("./Workspace.jsx"));
function currentRoute() { return window.location.hash.slice(1) || "/"; }

export default function App({ onAccount, user, onLogout }) {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const update = () => setRoute(currentRoute());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const openWorkspace = () => { window.location.hash = "workspace"; setRoute("workspace"); };
  if (route === "workspace") return <Suspense fallback={<div className="loading-screen">Loading workspace…</div>}><Workspace onBack={() => { window.location.hash = "/"; setRoute("/"); }} onAccount={onAccount} user={user} onLogout={onLogout} /></Suspense>;
  const page = route === "/" || !route.startsWith("/")
    ? <HomePage onAccount={onAccount} onOpenDashboard={openWorkspace} />
    : <PublicPage route={route.slice(1)} onAccount={onAccount} onOpenDashboard={openWorkspace} />;
  return <div key={route} className="route-transition">{page}</div>;
}
