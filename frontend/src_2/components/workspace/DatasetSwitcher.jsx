import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../Icons";
import DatasetMark from "../DatasetMark";
import { useDataset } from "../../context/DatasetContext";
import { datasetId, datasetName, describeMeta, extractMeta, middleTruncate, splitDatasets } from "../../utils/datasetMeta";

/* Dataset switcher. Lives in the top bar (next to the conversation, where the context matters)
   instead of the sidebar. Searchable, keyboard-driven, handles long names, and keeps tool-created
   temporary results out of the main list. Switching never clears the conversation. */
const DatasetSwitcher = forwardRef(function DatasetSwitcher({ selected, onSelect }, ref) {
  const { datasets, datasetsStatus, datasetsError, refreshDatasets } = useDataset();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showTemp, setShowTemp] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef(null), trigger = useRef(null), input = useRef(null);
  const listId = useId();

  const { imported, temporary } = useMemo(() => splitDatasets(datasets), [datasets]);
  const toRow = (d) => ({ id: datasetId(d), name: datasetName(d), parts: describeMeta(d), raw: d });
  const q = query.trim().toLowerCase();
  const match = (r) => !q || String(r.name).toLowerCase().includes(q);
  const rows = useMemo(() => imported.map(toRow).filter(match), [imported, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const tempRows = useMemo(() => temporary.map(toRow).filter(match), [temporary, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const tempVisible = showTemp || (q && tempRows.length > 0);
  const options = useMemo(() => [...rows, ...(tempVisible ? tempRows : [])], [rows, tempRows, tempVisible]);

  const current = datasets.find((d) => datasetId(d) === selected);
  const currentName = selected ? (current ? datasetName(current) : selected) : "";
  const currentMeta = current ? extractMeta(current) : null;

  const close = useCallback((refocus = true) => { setOpen(false); setQuery(""); if (refocus) trigger.current?.focus(); }, []);
  useImperativeHandle(ref, () => ({ open: () => setOpen(true) }), []);

  useEffect(() => { if (open) { setActive(Math.max(0, options.findIndex((o) => o.id === selected))); requestAnimationFrame(() => input.current?.focus()); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (root.current && !root.current.contains(e.target)) close(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, close]);
  useEffect(() => { document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" }); }, [active, listId]);

  function choose(id) { onSelect(id); close(); }
  function onKeyDown(e) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, options.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (options[active]) choose(options[active].id); }
    else if (e.key === "Escape") { e.preventDefault(); close(); }
  }

  const renderRow = (r, i, isTemp) => (
    <li key={r.id} id={`${listId}-${i}`} role="option" aria-selected={r.id === selected} className={`opt${i === active ? " is-active" : ""}${isTemp ? " is-temp" : ""}`}
      onMouseEnter={() => setActive(i)} onClick={() => choose(r.id)}>
      <DatasetMark name={r.name} size={32} />
      <span className="opt-text">
        <span className="opt-name" title={r.name}>{middleTruncate(r.name, 38)}</span>
        {r.parts.length > 0 && <span className="opt-meta">{r.parts.map((p) => <span key={p} className="num">{p}</span>)}</span>}
      </span>
      {isTemp && <span className="badge">Temp</span>}
      {r.id === selected && <Icon name="check" size={18} className="opt-check" />}
    </li>
  );

  const metaParts = currentMeta ? [currentMeta.rows != null && `${new Intl.NumberFormat("en-US").format(currentMeta.rows)} rows`, currentMeta.cols != null && `${currentMeta.cols} cols`].filter(Boolean) : [];

  return (
    <div className="dsw" ref={root}>
      <button ref={trigger} type="button" className={`dsw-trigger${selected ? "" : " is-empty"}`} aria-haspopup="dialog" aria-expanded={open}
        onClick={() => (open ? close(false) : setOpen(true))}>
        <DatasetMark name={selected ? currentName : "none"} size={34} />
        <span className="dsw-text">
          <span className="dsw-label">Active dataset</span>
          <span className="dsw-name" title={currentName || undefined}>{selected ? currentName : "Choose a dataset"}</span>
        </span>
        {metaParts.length > 0 && <span className="dsw-meta">{metaParts.map((p) => <span key={p} className="chip num">{p}</span>)}</span>}
        <Icon name="chevron" size={18} className="dsw-chev" />
      </button>

      {open && (
        <>
          <button type="button" className="sheet-backdrop" aria-label="Close dataset list" onClick={() => close()} tabIndex={-1} />
          <div className="popover dsw-pop" role="dialog" aria-label="Choose a dataset">
            <div className="dsw-search">
              <Icon name="search" size={17} />
              <input ref={input} type="search" role="combobox" aria-expanded="true" aria-controls={listId} aria-activedescendant={options.length ? `${listId}-${active}` : undefined}
                aria-label="Search datasets" placeholder="Search datasets" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown} autoComplete="off" />
            </div>

            <div className="dsw-body">
              {datasetsStatus === "loading" && !datasets.length && <div className="dsw-skel" aria-hidden="true"><i /><i /><i /></div>}
              {datasetsStatus === "error" && (
                <div className="dsw-note is-error" role="alert"><Icon name="alertcircle" size={17} /><span>{datasetsError || "Unable to load datasets."}</span><button type="button" className="btn btn--link" onClick={refreshDatasets}>Retry</button></div>
              )}
              {datasetsStatus === "ready" && !datasets.length && (
                <div className="dsw-empty"><strong>No dataset yet</strong><p>Upload a CSV file to start analyzing it.</p></div>
              )}

              {(rows.length > 0 || imported.length > 0) && (
                <>
                  <p className="dsw-group">Your datasets <span className="num">{imported.length}</span></p>
                  <ul role="listbox" id={listId} aria-label="Your datasets" className="dsw-list">{rows.map((r, i) => renderRow(r, i, false))}</ul>
                  {q && rows.length === 0 && tempRows.length === 0 && <p className="dsw-note">No dataset matches “{query}”.</p>}
                </>
              )}

            </div>

            {temporary.length > 0 && (
              <div className="dsw-temp">
                <button type="button" className="dsw-temp-toggle" aria-expanded={tempVisible} onClick={() => setShowTemp((v) => !v)}>
                  <Icon name="clock" size={15} /><span>Temporary results</span><span className="num">{temporary.length}</span><Icon name="chevron" size={15} className="dsw-chev" />
                </button>
                {tempVisible && (
                  <>
                    <p className="dsw-hint">Created by analysis tools. Not part of your uploaded files.</p>
                    <ul className="dsw-list" role="listbox" aria-label="Temporary results">{tempRows.map((r, i) => renderRow(r, rows.length + i, true))}</ul>
                  </>
                )}
              </div>
            )}

            <div className="dsw-foot">
              <Link to="/upload" className="btn btn--secondary btn--sm" onClick={() => close(false)}><Icon name="upload" size={16} />Upload a CSV</Link>
              {selected && <button type="button" className="btn btn--link" onClick={() => choose("")}>Work without a dataset</button>}
            </div>
          </div>
        </>
      )}
    </div>
  );
});

export default DatasetSwitcher;
