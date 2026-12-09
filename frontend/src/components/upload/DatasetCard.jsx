import Icon from "../Icons";
import { formatBytes } from "../../utils/format";

const LIMIT = 12;

function ColumnChips({ columns }) {
  const shown = columns.slice(0, LIMIT);
  return (
    <ul className="ds-cols">
      {shown.map((c, i) => (
        <li key={`${c.name}-${i}`} title={c.dtype ? `${c.name} (${c.dtype})` : c.name}>
          <span>{c.name}</span>{c.dtype && <em>{c.dtype}</em>}
        </li>
      ))}
      {columns.length > LIMIT && <li className="more">+{columns.length - LIMIT} more</li>}
    </ul>
  );
}

export default function DatasetCard({ file, status, progress, phase, headerCols, meta, onRemove, onChange }) {
  const editable = status === "selected" || status === "error";
  const backendCols = meta?.columns?.length ? meta.columns : null;
  const localCols = headerCols?.length ? headerCols.map((name) => ({ name })) : null;
  const pct = Math.round((progress ?? 0) * 100);

  return (
    <div className="ds-card" data-status={status}>
      <div className="ds-head">
        <span className="ds-file"><Icon name={status === "success" ? "check" : "file"} size={22} /></span>
        <div className="ds-id">
          <strong title={file.name}>{file.name}</strong>
          <span className="ds-sub"><span className="num">{formatBytes(file.size)}</span><span className="ds-chip">CSV</span></span>
        </div>
        {editable && <button type="button" className="icon-btn" onClick={onRemove} aria-label="Remove file"><Icon name="close" size={18} /></button>}
      </div>

      {status === "uploading" && (
        <div className="ds-progress">
          <div className={`bar ${phase === "processing" || progress === null ? "indeterminate" : ""}`} role="progressbar" aria-label="Upload progress"
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={phase === "sending" && progress !== null ? pct : undefined}>
            <i style={phase === "sending" && progress !== null ? { width: `${pct}%` } : undefined} />
          </div>
          <span className="num">{phase === "processing" ? "Processing on the server…" : progress !== null ? `Uploading ${pct}%` : "Uploading…"}</span>
        </div>
      )}

      {status === "success" && (
        <p className="ds-ready"><Icon name="check" size={16} /> Dataset ready. Opening your workspace…</p>
      )}

      {status === "success" && meta && (meta.rows !== null || meta.cols !== null) && (
        <dl className="ds-stats">
          {meta.rows !== null && <div><dt>Rows</dt><dd className="num">{new Intl.NumberFormat("en-US").format(meta.rows)}</dd></div>}
          {meta.cols !== null && <div><dt>Columns</dt><dd className="num">{new Intl.NumberFormat("en-US").format(meta.cols)}</dd></div>}
        </dl>
      )}

      {(backendCols || localCols) && (
        <div className="ds-cols-wrap">
          <span className="ds-cols-title">{status === "success" && backendCols ? "Columns" : "Columns found in your file"}</span>
          <ColumnChips columns={status === "success" && backendCols ? backendCols : localCols || backendCols} />
        </div>
      )}

      {editable && <button type="button" className="btn btn--link" onClick={onChange}>Choose a different file</button>}
    </div>
  );
}
