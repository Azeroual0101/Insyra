import { useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { normalizeMarkdown } from "../../utils/normalizeMarkdown";
import Icon from "../Icons";
import FocusView from "./FocusView";
import DataTable from "./DataTable";
import ChartView, { resolveChart } from "./ChartView";
import useReducedMotion from "../../hooks/useReducedMotion";
import { blockKind, formatValue } from "../../utils/format";
import { downloadChartPng, downloadCsv } from "../../utils/exportTools";

function ToolButton({ icon, label, onClick, disabled }) {
  return <button type="button" className="btn btn--secondary btn--sm tool-btn" onClick={onClick} disabled={disabled} title={label} aria-label={label}><Icon name={icon} size={16} /><span>{label}</span></button>;
}

export function TextBlock({ block }) {
  const content = normalizeMarkdown(block.content);

  return (
    <div className="text-block">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        disallowedElements={["img"]}
        components={{ table: ({ node, ...props }) => (
          <div className="text-table-scroll" tabIndex={0} role="region" aria-label="Scrollable table">
            <table {...props} />
          </div>
        ) }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export function MetricGrid({ items }) {
  return (
    <div className="metric-grid" data-count={items.length}>
      {items.map((b, i) => (
        <div className="metric" key={i}>
          <span className="metric-label">{b.label}</span>
          <strong className="metric-value num">{formatValue(b.value)}{b.unit ? <small>{b.unit}</small> : null}</strong>
        </div>
      ))}
    </div>
  );
}

export function TableBlock({ block }) {
  const [open, setOpen] = useState(false);
  const columns = useMemo(() => block.columns || [], [block.columns]);
  const rows = useMemo(() => block.rows || [], [block.rows]);
  const sub = `${rows.length} ${rows.length === 1 ? "row" : "rows"}, ${columns.length} ${columns.length === 1 ? "column" : "columns"}`;
  const tools = <ToolButton icon="download" label="Download CSV" onClick={() => downloadCsv(columns, rows, "insyra-table")} disabled={!rows.length} />;
  return (
    <section className="data-card">
      <header className="data-head">
        <div><h3>Table</h3><p>{sub}</p></div>
        <div className="data-tools">{tools}<ToolButton icon="expand" label="Expand" onClick={() => setOpen(true)} /></div>
      </header>
      <DataTable columns={columns} rows={rows} className="inline-table" />
      <FocusView open={open} onClose={() => setOpen(false)} title="Table" subtitle={sub} actions={tools}>
        <DataTable columns={columns} rows={rows} className="focus-table" />
      </FocusView>
    </section>
  );
}

export function ChartBlock({ block }) {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const inlineRef = useRef(null);
  const focusRef = useRef(null);
  const { values, keys, xKey, yKey, type, renderable } = resolveChart(block);
  const title = block.title || "Visualization";

  async function save(ref) {
    try { await downloadChartPng(ref.current, title); setNote(""); }
    catch { setNote("Couldn’t export this chart as an image."); }
  }

  if (!renderable) {
    const empty = !values.length;
    const fallbackRows = values.map((v) => keys.map((k) => v[k]));
    return (
      <section className="data-card">
        <header className="data-head"><div><h3>{title}</h3><p>{block.chart_type || "Chart"}</p></div></header>
        <p className="empty-note">
          {empty ? "This chart has no data to display."
            : type === "boxplot" ? "Boxplot rendering isn’t available yet. The underlying data is shown below."
            : `The “${block.chart_type || "unknown"}” chart type can’t be rendered yet. The underlying data is shown below.`}
        </p>
        {!empty && <DataTable columns={keys} rows={fallbackRows} className="inline-table" />}
      </section>
    );
  }

  const sub = <><span className="tag">{type}</span><span>{xKey}</span>{type !== "pie" && <span>{yKey}</span>}</>;
  const png = (ref) => <ToolButton icon="download" label="Download PNG" onClick={() => save(ref)} />;
  return (
    <section className="data-card chart-card">
      <header className="data-head">
        <div><h3>{title}</h3><p className="chart-sub">{sub}</p></div>
        <div className="data-tools">{png(inlineRef)}<ToolButton icon="expand" label="Expand" onClick={() => setOpen(true)} /></div>
      </header>
      <div className="chart-body" ref={inlineRef}>{!open && <ChartView block={block} animate={!reduced} />}</div>
      {note && <p className="empty-note" role="status">{note}</p>}
      <FocusView open={open} onClose={() => setOpen(false)} title={title} subtitle={`${type} chart, ${values.length} data points`} actions={png(focusRef)}>
        <div className="chart-body is-focus" ref={focusRef}><ChartView block={block} animate={!reduced} /></div>
      </FocusView>
    </section>
  );
}

// Adaptive layout: groups consecutive metrics into one grid, keeps the backend's block order.
function group(blocks) {
  const out = [];
  for (const b of blocks) {
    const kind = blockKind(b);
    const last = out[out.length - 1];
    if (kind === "metric" && last?.kind === "metric") last.items.push(b);
    else out.push({ kind, items: [b] });
  }
  return out;
}

export function ResponseBody({ blocks = [], errors = [] }) {
  return (
    <div className="report-body">
      {group(blocks).map((g, i) => {
        if (g.kind === "text") return <TextBlock key={i} block={g.items[0]} />;
        if (g.kind === "metric") return <MetricGrid key={i} items={g.items} />;
        if (g.kind === "table") return <TableBlock key={i} block={g.items[0]} />;
        if (g.kind === "chart") return <ChartBlock key={i} block={g.items[0]} />;
        return null;
      })}
      {errors.map((err, i) => <div key={i} className="tool-error" role="alert"><Icon name="alert" size={16} /><span>{typeof err === "string" ? err : err?.message ?? JSON.stringify(err)}</span></div>)}
    </div>
  );
}
