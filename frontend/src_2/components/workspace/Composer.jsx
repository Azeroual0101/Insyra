import { useEffect, useRef } from "react";
import Icon from "../Icons";
import DatasetMark from "../DatasetMark";

export default function Composer({ value, onChange, onSubmit, loading, selected, name, onOpenDatasets, inputRef }) {
  const local = useRef(null);
  const ref = inputRef || local;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value, ref]);

  function onKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); onSubmit(); }
  }

  const canSend = !loading && value.trim().length > 0;
  return (
    <div className="composer-wrap">
      <form className="composer" onSubmit={(e) => { e.preventDefault(); if (canSend) onSubmit(); }}>
        <textarea ref={ref} rows={1} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown}
          placeholder={selected ? "Ask Yra a question about your data…" : "Ask a question, or choose a dataset first…"}
          aria-label="Your question" disabled={loading} />
        <div className="composer-bar">
          <button type="button" className="composer-ds" onClick={onOpenDatasets} title="Change dataset">
            <DatasetMark name={selected ? name : "none"} size={20} />
            <span>{selected ? name : "No dataset"}</span>
          </button>
          <span className="composer-keys"><kbd>Enter</kbd> to send <kbd>Shift</kbd>+<kbd>Enter</kbd> new line</span>
          <button type="submit" className="btn btn--primary send-btn" disabled={!canSend} data-loading={loading || undefined} aria-label="Send question">
            {loading ? <span className="spinner" aria-hidden="true" /> : null}
            <span>{loading ? "Analyzing" : "Send"}</span>{!loading && <Icon name="send" size={17} />}
          </button>
        </div>
      </form>
      <p className="composer-hint">AI answers may need verification. Figures come from the analysis tools.</p>
    </div>
  );
}
