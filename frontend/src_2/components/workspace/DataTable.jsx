import { useMemo, useState } from "react";
import { formatValue } from "../../utils/format";

function compare(a, b) {
  if (a === null || a === undefined) return b === null || b === undefined ? 0 : 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

// Shows every column and row it receives. Sorting only changes the display order.
export default function DataTable({ columns, rows, className = "" }) {
  const [sort, setSort] = useState({ col: null, dir: "asc" });
  const numeric = useMemo(() => columns.map((_, c) => { const cells = rows.map((r) => r[c]).filter((v) => v !== null && v !== undefined && v !== ""); return cells.length > 0 && cells.every((v) => typeof v === "number"); }), [columns, rows]);
  const view = useMemo(() => {
    if (sort.col === null) return rows;
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((x, y) => dir * compare(x[sort.col], y[sort.col]));
  }, [rows, sort]);

  function toggle(c) {
    setSort((s) => (s.col !== c ? { col: c, dir: "asc" } : s.dir === "asc" ? { col: c, dir: "desc" } : { col: null, dir: "asc" }));
  }

  if (!rows.length) return <p className="empty-note">No rows to display.</p>;
  return (
    <div className={`table-scroll ${className}`} tabIndex={0} role="region" aria-label="Data table">
      <table>
        <thead>
          <tr>
            {columns.map((col, c) => (
              <th key={c} className={numeric[c] ? "is-num" : ""} aria-sort={sort.col === c ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                <button type="button" onClick={() => toggle(c)} title="Sort">
                  <span>{col}</span><i aria-hidden="true">{sort.col === c ? (sort.dir === "asc" ? "↑" : "↓") : ""}</i>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {view.map((row, r) => (
            <tr key={r}>{row.map((cell, c) => <td key={c} className={numeric[c] ? "is-num num" : ""}>{formatValue(cell)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
