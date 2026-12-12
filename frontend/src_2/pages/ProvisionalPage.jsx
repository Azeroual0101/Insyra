import { Link } from "react-router-dom";
import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import "../styles/marketing.css";

const pages = {
  privacy: {
    title: "Privacy Policy",
    body: "No privacy policy has been published yet. For now, the only fact stated here is how the app works: uploaded CSV files are sent to the application’s backend for processing. Retention, deletion and data-handling details will be documented here once they have been confirmed.",
  },
  terms: { title: "Terms of Service", body: "Terms of Service have not been written yet. This page is a placeholder and does not constitute a legal document." },
  cookies: { title: "Cookie Policy", body: "A Cookie Policy has not been written yet. This page is a placeholder and does not constitute a legal document." },
  docs: { title: "Documentation", body: "Documentation is in preparation. In the meantime, the How it works and FAQ sections of the home page describe what Insyra does today." },
  contact: { title: "Contact", body: "No public contact channel has been set up yet. It will be listed here when available." },
  support: { title: "Support", body: "No support channel has been set up yet. It will be listed here when available." },
};

export default function ProvisionalPage({ page }) {
  const { title, body } = pages[page];
  return (
    <div className="marketing-page">
      <SiteHeader />
      <main className="provisional">
        <span className="provisional-badge">Provisional page</span>
        <h1>{title}</h1>
        <p>{body}</p>
        <p className="provisional-note">This page is a placeholder. Its final content has not been written yet.</p>
        <Link className="btn-secondary" to="/">← Back to home</Link>
      </main>
      <SiteFooter />
    </div>
  );
}
