import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { Link, NavLink } from "react-router-dom";
import Icon from "../Icons";
import BrandLogo from "./BrandLogo";
import { useShell } from "../../context/ShellContext";

const nav = [
  { to: "/start", label: "Start", icon: "sparkle" },
  { to: "/workspace", label: "Chat with Yra", icon: "message" },
  { to: "/dashboard", label: "Dashboards", icon: "chart", soon: true },
  { to: "/upload", label: "Upload data", icon: "upload" },
  { to: "/history", label: "Historique", icon: "message" },
];

export default function Sidebar() {
  const { collapsed, isMobile, mobileOpen, toggle, closeMobile, requestNewChat } = useShell();
  const rail = collapsed && !isMobile;
  const {user,signOut}=useAuth(); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function logout(){setBusy(true);setError("");try{await signOut();}catch(e){setError(e.message);}finally{setBusy(false);}}

  return (
    <>
      {isMobile && mobileOpen && <button type="button" className="sb-overlay" aria-label="Close menu" onClick={closeMobile} />}
      <aside id="app-sidebar" className="sb" data-collapsed={rail} data-open={mobileOpen} aria-label="Main navigation">
        <div className="sb-head">
          <Link to="/" className="sb-brand" aria-label="Insyra, back to home">
            <BrandLogo variant={rail ? "icon" : "full"} height={rail ? 34 : 30} alt="" />
          </Link>
          {!rail && !isMobile && (
            <button type="button" className="icon-btn" onClick={toggle} aria-label="Collapse sidebar" aria-expanded="true" aria-controls="app-sidebar"><Icon name="panel" size={18} /></button>
          )}
          {isMobile && <button type="button" className="icon-btn" onClick={closeMobile} aria-label="Close menu"><Icon name="close" size={18} /></button>}
        </div>

        <div className="sb-body">
          <button type="button" className="btn btn--primary sb-new" onClick={requestNewChat} data-tip="New conversation" aria-label="New conversation">
            <Icon name="plus" size={18} /><span className="sb-label">New conversation</span>
          </button>

          <nav aria-label="Primary" className="sb-nav">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} className="sb-item" data-tip={n.label} aria-label={rail ? n.label : undefined}>
                <Icon name={n.icon} size={19} /><span className="sb-label">{n.label}</span>{n.soon && <span className="sb-soon">Soon</span>}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="sb-foot">
          <Link to="/" className="sb-item" data-tip="Back to home" aria-label={rail ? "Back to home" : undefined}>
            <Icon name="home" size={19} /><span className="sb-label">Back to home</span>
          </Link>
          {rail && (
            <button type="button" className="sb-item" onClick={toggle} data-tip="Expand sidebar" aria-label="Expand sidebar" aria-expanded="false" aria-controls="app-sidebar">
              <Icon name="panel" size={19} />
            </button>
          )}
          <div className="sb-account" title={user.email}>{user.name}</div>
          <button type="button" className="sb-item" onClick={logout} disabled={busy} aria-label="Déconnexion" data-tip="Déconnexion"><Icon name="close" size={18}/><span className="sb-label">Déconnexion</span></button>
          {error&&<small className="auth-error" role="alert">{error}</small>}
          <p className="sb-version">Insyra prototype</p>
        </div>
      </aside>
    </>
  );
}
