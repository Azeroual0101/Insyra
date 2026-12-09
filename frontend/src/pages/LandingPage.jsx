import { Link } from "react-router-dom";
import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import HeroBackground from "../components/HeroBackground";
import Reveal from "../components/Reveal";
import Icon from "../components/Icons";
import "../styles/marketing.css";

const benefits = [
  { icon: "code", title: "Analytics Without Complexity", desc: "Explore your data without writing code." },
  { icon: "sparkle", title: "AI-Powered Exploration", desc: "Ask questions in natural language and get structured analyses." },
  { icon: "chart", title: "Interactive Visualizations", desc: "Turn results into charts, tables and indicators that are easy to understand." },
  { icon: "sliders", title: "Your Data, Your Decisions", desc: "Stay in control of the selected dataset and the analyses you request." },
];

const pipeline = [
  { icon: "database", title: "Your CSV file", desc: "Uploaded through the app and processed by the application’s backend." },
  { icon: "message", title: "Your question", desc: "An AI agent interprets it and chooses which analysis tools to run." },
  { icon: "code", title: "Python computation", desc: "Statistics and aggregations are calculated by Python tools." },
  { icon: "table", title: "A readable answer", desc: "AI helps present the results as metrics, tables and charts." },
];

const steps = [
  { n: "01", icon: "upload", title: "Upload Your Data", desc: "Import your CSV dataset." },
  { n: "02", icon: "message", title: "Ask Insyra", desc: "Ask your questions in natural language." },
  { n: "03", icon: "chart", title: "Explore Your Insights", desc: "Review the metrics, statistics, tables and charts generated." },
];

// Who Insyra is built for (intended audiences, not claims about existing customers).
const audiences = [
  { icon: "chart", title: "Analysts", desc: "Explore a dataset quickly, check the figures, and export tables and charts." },
  { icon: "table", title: "Business teams", desc: "Ask questions about your own data without writing code." },
  { icon: "database", title: "Anyone with a CSV", desc: "Upload a file and start asking questions in plain language." },
];

// REAL testimonials only, and only with the person's consent.
// Shape: { quote: "…", name: "Full name", role: "Job title", company: "Company (optional)" }
// While this array is empty, the section shows the honest "early users" message instead.
const testimonials = [];

// Fictional brands, used only to preview the layout. Not real companies or customers.
// Replace with REAL customers (with their permission) and set LOGOS_ARE_PLACEHOLDER to false.
const LOGOS_ARE_PLACEHOLDER = true;

const logoRows = [
  [
    { name: "Lumora", style: "bold", glyph: "sun" },
    { name: "quillon", style: "mono", glyph: "stack" },
    { name: "Verdex", style: "wide", glyph: "leaf" },
    { name: "Kairo Labs", style: "serif", glyph: "hex" },
    { name: "Brightmere", style: "bold", glyph: "bars" },
    { name: "NOVATERRA", style: "wide", glyph: "rings" },
    { name: "Tidewell", style: "serif", glyph: "wave" },
    { name: "zephra", style: "round", glyph: "bolt" },
  ],
  [
    { name: "Marlow & Finch", style: "serif", glyph: "diamond" },
    { name: "Ostrel", style: "bold", glyph: "orbit" },
    { name: "peakline", style: "mono", glyph: "peaks" },
    { name: "ORBITRA", style: "wide", glyph: "rings" },
    { name: "Brindle", style: "round", glyph: "grid" },
    { name: "Sundara", style: "serif", glyph: "sun" },
    { name: "Fenwick Group", style: "bold", glyph: "cross" },
    { name: "aurelia", style: "round", glyph: "leaf" },
  ],
];

function LogoGlyph({ type }) {
  const filled = {
    sun: <><circle cx="12" cy="12" r="4.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" fill="none" strokeWidth="2" strokeLinecap="round" /></>,
    stack: <><path d="M12 3 21 8l-9 5-9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" fill="none" strokeWidth="2" strokeLinejoin="round" /></>,
    leaf: <path d="M20 4C9 4 4 9 4 15c0 3 2 5 5 5 6 0 11-5 11-16ZM4 20c3-5 6-8 11-10" />,
    hex: <path d="M12 2.5 20.5 7.5v9L12 21.5 3.5 16.5v-9Z" />,
    bars: <path d="M5 20V11M12 20V4M19 20v-6" fill="none" strokeWidth="3.4" strokeLinecap="round" />,
    rings: <><circle cx="9" cy="12" r="6" fill="none" strokeWidth="2" /><circle cx="15" cy="12" r="6" fill="none" strokeWidth="2" /></>,
    wave: <path d="M2 12c3-6 6-6 9 0s6 6 9 0M2 18c3-6 6-6 9 0s6 6 9 0" fill="none" strokeWidth="2.2" strokeLinecap="round" />,
    bolt: <path d="M13 2 4 14h6l-1 8 9-12h-6Z" />,
    diamond: <path d="M12 2 22 12 12 22 2 12Z M12 8 16 12 12 16 8 12Z" fillRule="evenodd" />,
    orbit: <><circle cx="12" cy="12" r="3.5" /><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-30 12 12)" fill="none" strokeWidth="1.8" /></>,
    peaks: <path d="M2 20 9 6l4 8 3-5 6 11Z" />,
    grid: <><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="4" /></>,
    cross: <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" />,
  };
  return <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{filled[type]}</svg>;
}

function LogoWall() {
  return (
    <Reveal className="logo-wall" aria-label={LOGOS_ARE_PLACEHOLDER ? "Placeholder logo wall" : "Companies using Insyra"}>
      <p className="logo-wall-title">{LOGOS_ARE_PLACEHOLDER ? "Logo wall preview" : "Trusted by"}</p>
      {logoRows.map((row, r) => (
        <div className={`logo-row${r % 2 ? " reverse" : ""}`} key={r}>
          {[0, 1].map((copy) => (
            <ul className="logo-track" key={copy} aria-hidden={copy === 1 ? "true" : undefined}>
              {row.map((l) => (
                <li className={`brand brand-${l.style}`} key={`${copy}-${l.name}`}>
                  <LogoGlyph type={l.glyph} /><span>{l.name}</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      ))}
      {LOGOS_ARE_PLACEHOLDER && <p className="logo-wall-note">Fictional brands for layout only, not real customers.</p>}
    </Reveal>
  );
}

const metrics = [
  { label: "Revenue", value: "73,420", change: "+12.8%" },
  { label: "Orders", value: "1,248", change: "+8.2%" },
  { label: "Avg. basket", value: "58.83", change: "+4.1%" },
];
const barHeights = [35, 49, 42, 68, 57, 76, 60, 87, 72, 95, 81, 100];

const initials = (name) => name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

export default function LandingPage() {
  return (
    <div className="marketing-page">
      <SiteHeader />
      <main>
        <section className="hero-wrap">
          <HeroBackground />
          <div className="landing-hero">
            <div className="hero-copy">
              <span className="eyebrow">AI-assisted data analytics</span>
              <h1>Your data has answers. <em>Just ask.</em></h1>
              <p>Turn your data into understanding. Upload a CSV, ask questions in plain language, and explore the results as metrics, tables and interactive charts.</p>
              <div className="hero-actions">
                <Link className="btn-primary" to="/start">Start analyzing your data <span>→</span></Link>
                <Link className="btn-secondary" to={{ pathname: "/", hash: "#how" }}>See how it works</Link>
              </div>
              <div className="trust-line"><span>✓ CSV files</span><span>✓ Interactive charts</span><span>✓ AI assistant</span></div>
            </div>

            <div className="hero-preview" aria-label="Illustrative example of an Insyra analysis">
              <div className="preview-top"><div className="preview-dots"><i /><i /><i /></div><span>Insyra Analytics</span><span className="preview-live">Sample data</span></div>
              <div className="preview-content">
                <div className="preview-intro"><div><span className="preview-caption">OVERVIEW</span><h3>Sales dashboard</h3></div><span className="preview-pill">Last 12 months ▾</span></div>
                <div className="preview-kpis">{metrics.map((x) => <div key={x.label} className="preview-kpi"><span>{x.label}</span><strong>{x.value}</strong><small>↗ {x.change}</small></div>)}</div>
                <div className="preview-chart">
                  <div className="preview-chart-title"><strong>Sales over time</strong><span>Monthly</span></div>
                  <div className="bar-display">{barHeights.map((h, i) => <span key={i} style={{ height: `${h}%` }} />)}</div>
                  <div className="preview-months"><span>Jan</span><span>Apr</span><span>Jul</span><span>Oct</span><span>Dec</span></div>
                </div>
                <div className="preview-assistant"><p><strong>Insyra</strong><br />Sales grow over the period. Would you like to break down the variations by category?</p></div>
              </div>
            </div>
          </div>
        </section>

        <section className="mk-section" id="features">
          <div className="mk-container">
            <Reveal className="section-heading">
              <span className="eyebrow">Why Insyra?</span>
              <h2>Less manipulation.<br />More understanding.</h2>
              <p>Insyra helps you look at your data and understand it, without a technical setup.</p>
            </Reveal>
            <div className="benefit-grid">
              {benefits.map((b, i) => (
                <Reveal as="article" className="benefit-card" delay={i * 80} key={b.title}>
                  <div className="benefit-icon"><Icon name={b.icon} /></div>
                  <h3>{b.title}</h3>
                  <p>{b.desc}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="mk-section mk-alt" id="transparency">
          <div className="mk-container transparency">
            <Reveal className="transparency-copy">
              <span className="eyebrow">Built with Transparency</span>
              <h2>You should understand the analysis you get.</h2>
              <p>Insyra separates computation from explanation. The numbers come from code you can reason about; the AI helps you explore and read them.</p>
              <ul className="check-list">
                <li><Icon name="check" size={18} /><span>Statistical results are calculated by Python tools.</span></li>
                <li><Icon name="check" size={18} /><span>AI facilitates exploration and the presentation of results.</span></li>
                <li><Icon name="check" size={18} /><span>Results are shown as metrics, tables and charts, so they can be read and questioned.</span></li>
                <li><Icon name="check" size={18} /><span>Imported data is processed by the application’s backend.</span></li>
              </ul>

            </Reveal>

            <Reveal className="pipeline" delay={120}>
              <span className="pipeline-label">What happens when you ask a question</span>
              <ol>
                {pipeline.map((p) => (
                  <li key={p.title}>
                    <span className="pipeline-icon"><Icon name={p.icon} size={19} /></span>
                    <div><strong>{p.title}</strong><p>{p.desc}</p></div>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </section>

        <section className="mk-section" id="how">
          <div className="mk-container">
            <Reveal className="section-heading center">
              <span className="eyebrow">How It Works</span>
              <h2>From a CSV to insights, in three steps.</h2>
            </Reveal>
            <div className="steps-row">
              {steps.map((s, i) => (
                <Reveal className="step-card" delay={i * 100} key={s.n}>
                  <div className="step-top"><span className="step-num">{s.n}</span><span className="step-icon"><Icon name={s.icon} size={20} /></span></div>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="mk-section mk-alt" id="community">
          <div className="mk-container">
            <Reveal className="section-heading center">
              <span className="eyebrow">Our community</span>
              <h2>{testimonials.length ? "What our users say" : "Made for people who work with data."}</h2>
              <p>{testimonials.length ? "Feedback from people who use Insyra." : "Insyra is in early development. Real feedback from its users will appear here."}</p>
            </Reveal>

            <LogoWall />

            {testimonials.length > 0 && (
              <div className="voice-grid">
                {testimonials.map((t, i) => (
                  <Reveal as="figure" className="voice-card" delay={i * 80} key={t.name}>
                    <blockquote>{t.quote}</blockquote>
                    <figcaption>
                      <span className="voice-avatar" aria-hidden="true">{initials(t.name)}</span>
                      <span><strong>{t.name}</strong><small>{[t.role, t.company].filter(Boolean).join(", ")}</small></span>
                    </figcaption>
                  </Reveal>
                ))}
              </div>
            )}

            <div className="audience-grid">
              {audiences.map((a, i) => (
                <Reveal as="article" className="audience-card" delay={i * 80} key={a.title}>
                  <div className="benefit-icon"><Icon name={a.icon} /></div>
                  <h3>{a.title}</h3>
                  <p>{a.desc}</p>
                </Reveal>
              ))}
            </div>

            {testimonials.length === 0 && (
              <Reveal className="early-card" delay={120}>
                <div>
                  <h3>Be one of the first people to try Insyra.</h3>
                  <p>Upload a CSV, ask your questions, and see what the analysis gives you.</p>
                </div>
                <Link className="cta-button" to="/start">Try it with your data <Icon name="arrow" size={18} /></Link>
              </Reveal>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}