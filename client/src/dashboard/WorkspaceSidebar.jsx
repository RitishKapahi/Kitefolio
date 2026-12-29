import { ArrowUpLeft, House } from "lucide-react";

export default function WorkspaceSidebar({ tabs, tab, onTab, onBack, open }) {
  return <aside className={`app-sidebar workspace-sidebar ${open ? "mobile-open" : ""}`}>
    <div className="sidebar-label">Workspace</div>
    <nav aria-label="Workspace navigation" className="workspace-nav">
      {tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={`side-link ${tab === id ? "active" : ""}`} aria-current={tab === id ? "page" : undefined} onClick={() => onTab(id)}><Icon size={18} aria-hidden="true" />{label}</button>)}
    </nav>
    <div className="sidebar-bottom">
      <button type="button" className="sidebar-home" onClick={onBack}>
        <span className="sidebar-home-icon"><House size={18} aria-hidden="true" /></span>
        <span className="sidebar-home-copy"><strong>Home</strong><small>Visit the landing page</small></span>
        <ArrowUpLeft className="sidebar-home-arrow" size={15} aria-hidden="true" />
      </button>
    </div>
  </aside>;
}
