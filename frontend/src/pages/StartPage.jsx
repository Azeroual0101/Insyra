import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import HeroBackground from "../components/HeroBackground";
import Reveal from "../components/Reveal";
import Icon from "../components/Icons";
import DatasetMark from "../components/DatasetMark";
import { useDataset } from "../context/DatasetContext";
import { datasetId, datasetName, describeMeta, middleTruncate, splitDatasets } from "../utils/datasetMeta";
import "../styles/marketing.css";
import "../styles/start.css";

// Each choice leads to its own page.
const actions = [
  { key: "chat", icon: "message", title: "Chat with Yra", desc: "Ask questions about your dataset in plain language and get metrics, tables and charts.", cta: "Open Yra", to: "/workspace", needsDataset: true },
  { key: "dashboard", icon: "chart", title: "Build a dashboard", desc: "Trace charts and assemble them into a dashboard.", cta: "Learn more", to: "/dashboard", soon: true },
  { key: "upload", icon: "upload", title: "Upload a new dataset", desc: "Add a CSV file and start a new analysis.", cta: "Upload a CSV", to: "/upload" },
];

export default function StartPage() {
  const { datasets, datasetsStatus, datasetsError, refreshDatasets, selectedDataset, setSelectedDataset } = useDataset();
  const [query, setQuery] = useState("");

  useEffect(() => { refreshDatasets(); }, [refreshDatasets]);

  // Only the user's imported files are listed; temporary tool results never appear here.
  const { imported } = useMemo(() => splitDatasets(datasets), [datasets]);
  const q = query.trim().toLowerCase();
  const shown = q ? imported.filter((d) => String(datasetName(d)).toLowerCase().includes(q)) : imported;
  const selected = imported.find((d) => datasetId(d) === selectedDataset);
  const loading = datasetsStatus === "loading" && !datasets.length;
  const empty = datasetsStatus === "ready" && imported.length === 0;

  return (
    <div className="marketing-page start-page">
      <SiteHeader />
      <main>
        <section className="hero-wrap start-hero">
          <HeroBackground />
          <div className="start-hero-inner">
            <span className="eyebrow">Get started</span>
            <h1>Where would you like to start?</h1>
            <p>Pick one of your datasets, then choose what to do with it. New here? Upload a CSV first.</p>
          </div>
        </section>

        <div className="start-body">
          <Reveal as="section" className="start-step" aria-labelledby="step-data">
            <header className="start-step-head">
              <span className="start-num" aria-hidden="true">1</span>
              <div>
                <h2 id="step-data">Your datasets</h2>
                <p>Select the dataset you want to work with.</p>
              </div>
              {imported.length > 6 && (
                <label className="start-search"><Icon name="search" size={16} />
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search datasets" aria-label="Search datasets" />
                </label>
              )}
            </header>

            {loading && <div className="start-skel" aria-hidden="true"><i /><i /><i /><i /></div>}
            {datasetsStatus === "error" && (
              <div className="start-note is-error" role="alert"><Icon name="alertcircle" size={18} /><span>{datasetsError || "Unable to load your datasets."}</span><button type="button" className="btn btn--secondary btn--sm" onClick={refreshDatasets}>Retry</button></div>
            )}
            {empty && (
              <div className="start-empty">
                <span className="start-empty-icon"><Icon name="database" size={22} /></span>
                <div><strong>No dataset yet</strong><p>Upload your first CSV file to start analyzing it with Yra.</p></div>
                <Link className="btn btn--primary btn--sm" to="/upload">Upload a CSV</Link>
              </div>
            )}

            {imported.length > 0 && (
              <>
                <div className="start-grid" role="radiogroup" aria-label="Your datasets">
                  {shown.map((d) => {
                    const id = datasetId(d), name = datasetName(d), parts = describeMeta(d), on = id === selectedDataset;
                    return (
                      <button key={id} type="button" role="radio" aria-checked={on} className={`start-ds${on ? " is-on" : ""}`} onClick={() => setSelectedDataset(id)}>
                        <DatasetMark name={name} size={38} />
                        <span className="start-ds-text">
                          <span className="start-ds-name" title={name}>{middleTruncate(name, 36)}</span>
                          {parts.length > 0 && <span className="start-ds-meta">{parts.map((p) => <span key={p} className="num">{p}</span>)}</span>}
                        </span>
                        <span className="start-radio" aria-hidden="true">{on && <Icon name="check" size={14} />}</span>
                      </button>
                    );
                  })}
                </div>
                {q && shown.length === 0 && <p className="start-note">No dataset matches “{query}”.</p>}
              </>
            )}
          </Reveal>

          <Reveal as="section" className="start-step" delay={100} aria-labelledby="step-action">
            <header className="start-step-head">
              <span className="start-num" aria-hidden="true">2</span>
              <div>
                <h2 id="step-action">What do you want to do?</h2>
                <p>{selected ? <>Working with <strong>{middleTruncate(datasetName(selected), 40)}</strong>.</> : "Choose a dataset above to unlock Yra, or upload a new one."}</p>
              </div>
            </header>

            <div className="start-actions">
              {actions.map((a) => {
                const locked = a.needsDataset && !selected;
                const body = (
                  <>
                    <span className="start-action-icon"><Icon name={a.icon} size={22} /></span>
                    <span className="start-action-title">{a.title}{a.soon && <span className="badge">Coming soon</span>}{a.key === "upload" && empty && <span className="badge is-reco">Start here</span>}</span>
                    <span className="start-action-desc">{a.desc}</span>
                    <span className="start-action-cta">{locked ? "Select a dataset first" : a.cta}{!locked && <Icon name="arrow" size={16} />}</span>
                  </>
                );
                return locked
                  ? <div key={a.key} className="start-action is-locked" aria-disabled="true">{body}</div>
                  : <Link key={a.key} to={a.to} className={`start-action${a.soon ? " is-soon" : ""}`}>{body}</Link>;
              })}
            </div>
          </Reveal>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
