import { Link } from "react-router-dom";
import Icon from "./Icons";

const home = (hash) => ({ pathname: "/", hash });

// Only real destinations: anchors that exist on the landing page, real routes,
// or clearly-labelled provisional pages. No "#" placeholders.
const columns = [
  { title: "Product", links: [
    { label: "Features", to: home("#features") },
    { label: "How It Works", to: home("#how") },
    { label: "AI Workspace", to: "/workspace" },
    { label: "Get Started", to: "/start" },
  ] },
  { title: "Resources", links: [
    { label: "Documentation", to: "/docs", soon: true },
    { label: "FAQ", to: home("#faq") },
    { label: "Contact", to: "/contact", soon: true },
    { label: "Support", to: "/support", soon: true },
  ] },
  { title: "Legal", links: [
    { label: "Privacy Policy", to: "/privacy", soon: true },
    { label: "Terms of Service", to: "/terms", soon: true },
    { label: "Cookie Policy", to: "/cookies", soon: true },
  ] },
];

export default function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer-pro">
      <div className="footer-inner">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link to="/" className="footer-logo" aria-label="Insyra - Home">
              <img src="/insyra-logo.png" alt="Insyra" />
            </Link>
            <p>Insyra is an AI-assisted data analytics prototype for exploring CSV datasets through natural language, tables and interactive charts.</p>
            <p className="footer-slogan">Turn your data into understanding.</p>
            {/* Social links: add here only once real profile URLs exist. */}
          </div>

          {columns.map((col) => (
            <nav className="footer-col" key={col.title} aria-label={col.title}>
              <h3>{col.title}</h3>
              <ul>
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to}>{l.label}</Link>
                    {l.soon && <span className="footer-soon">Soon</span>}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="footer-bottom">
          <p>© {year} Insyra. All rights reserved.</p>
          <button type="button" className="back-to-top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
            Back to top <Icon name="up" size={15} />
          </button>
        </div>
      </div>
    </footer>
  );
}
