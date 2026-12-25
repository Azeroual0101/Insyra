import { useAuth } from "../context/AuthContext";
import { Link, NavLink } from "react-router-dom";

export default function SiteHeader() {
  const {user} = useAuth();
  return (
    <header className="site-topbar">
      <div className="site-topbar-inner">
        <Link className="site-logo" to="/" aria-label="Insyra - Home">
          <img src="/insyra-logo.png" alt="Insyra" className="site-logo-image" />
        </Link>

        <nav className="site-nav" aria-label="Main navigation">
          <NavLink to="/" end>Home</NavLink>
          <Link to={{ pathname: "/", hash: "#features" }}>Features</Link>
          <Link to={{ pathname: "/", hash: "#how" }}>How it works</Link>
          <Link to={{ pathname: "/", hash: "#faq" }}>FAQ</Link>
          <NavLink to="/workspace">Workspace</NavLink>
          {user ? <NavLink to="/history">Historique</NavLink> : <NavLink to="/login">Connexion</NavLink>}
        </nav>

        <Link className="site-nav-cta" to="/start">
          Get started <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </header>
  );
}
