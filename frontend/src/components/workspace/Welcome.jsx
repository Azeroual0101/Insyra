import { Link } from "react-router-dom";
import Icon from "../Icons";
import DatasetMark from "../DatasetMark";
import { AmbientConstellation } from "../Constellation";
import { describeMeta } from "../../utils/datasetMeta";

export const SUGGESTIONS = [
  { icon: "layers", title: "Explore dataset structure", desc: "Columns, data types and what each one contains.", prompt: "Describe the structure of the selected dataset: its columns and data types." },
  { icon: "sliders", title: "Discover statistical patterns", desc: "Summary statistics for the numeric columns.", prompt: "Show the dataset statistics" },
  { icon: "search", title: "Analyze missing values", desc: "Find where the data has gaps.", prompt: "Analyze missing values" },
  { icon: "chart", title: "Generate a visualization", desc: "Start with a chart and refine it afterwards.", prompt: "Create a bar chart that summarizes the dataset" },
];

export default function Welcome({ selected, name, dataset, onPick, onOpenDatasets, disabled }) {
  const parts = dataset ? describeMeta(dataset) : [];
  return (
    <section className="welcome">
      <AmbientConstellation />
      <div className="welcome-inner">
        <h2 className="welcome-title">What would you like to discover today?</h2>
        <p className="welcome-sub">Ask Yra in plain language. It runs the analysis and returns metrics, tables and charts.</p>

        {selected ? (
          <div className="welcome-ctx">
            <DatasetMark name={name} size={40} />
            <div className="welcome-ctx-text">
              <span>Ready to analyze</span>
              <strong title={name}>{name}</strong>
              {parts.length > 0 && <em>{parts.map((p) => <span key={p} className="num">{p}</span>)}</em>}
            </div>
            <button type="button" className="btn btn--secondary btn--sm" onClick={onOpenDatasets}>Change</button>
          </div>
        ) : (
          <div className="welcome-ctx is-empty">
            <DatasetMark name="none" size={40} />
            <div className="welcome-ctx-text"><span>No dataset selected</span><strong>Pick a dataset to start</strong></div>
            <div className="welcome-ctx-actions">
              <button type="button" className="btn btn--primary btn--sm" onClick={onOpenDatasets}>Choose dataset</button>
              <Link className="btn btn--secondary btn--sm" to="/upload">Upload CSV</Link>
            </div>
          </div>
        )}

        <ul className="suggestions">
          {SUGGESTIONS.map((s) => (
            <li key={s.title}>
              <button type="button" onClick={() => onPick(s.prompt)} disabled={disabled}>
                <span className="sg-icon"><Icon name={s.icon} size={18} /></span>
                <span className="sg-text"><strong>{s.title}</strong><span>{s.desc}</span></span>
                <Icon name="arrow" size={16} className="sg-arrow" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
