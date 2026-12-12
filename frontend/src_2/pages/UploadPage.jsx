import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDataset } from "../context/DatasetContext";
import { uploadDataset } from "../services/api";
import Topbar from "../components/shell/Topbar";
import Icon from "../components/Icons";
import { StoryConstellation } from "../components/Constellation";
import DropZone from "../components/upload/DropZone";
import DatasetCard from "../components/upload/DatasetCard";
import useReducedMotion from "../hooks/useReducedMotion";
import { extractMeta } from "../utils/datasetMeta";
import { readCsvHeader } from "../utils/csvHeader";
import "../styles/upload.css";

const benefits = [
  { icon: "nodes", title: "Understand your data", desc: "See what your dataset contains before you ask a single question." },
  { icon: "message", title: "Ask intelligent questions", desc: "Use plain language. The assistant chooses the right analysis tools." },
  { icon: "chart", title: "Visualize meaningful insights", desc: "Get metrics, tables and charts you can read, expand and export." },
];

export default function UploadPage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { setSelectedDataset, refreshDatasets } = useDataset();
  const picker = useRef(null);
  const timers = useRef([]);
  const [file, setFile] = useState(null);
  const [headerCols, setHeaderCols] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | selected | uploading | success | error
  const [progress, setProgress] = useState(null);
  const [phase, setPhase] = useState("sending");
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);


  useEffect(() => {
    setHeaderCols(null);
    if (!file) return undefined;
    let cancelled = false;
    readCsvHeader(file).then((cols) => { if (!cancelled) setHeaderCols(cols); });
    return () => { cancelled = true; };
  }, [file]);

  function later(fn, ms) { timers.current.push(setTimeout(fn, ms)); }

  function enterWorkspace(delay = 0) {
    setLeaving(true);
    later(() => navigate("/workspace"), reduced ? 0 : 380 + delay);
  }

  function selectFile(next) {
    if (!next || status === "uploading" || status === "success") return;
    if (!next.name.toLowerCase().endsWith(".csv")) {
      setError("This version supports CSV files only. Choose a file ending in .csv.");
      if (!file) setStatus("idle");
      return;
    }
    setError(""); setFile(next); setStatus("selected"); setMeta(null); setProgress(null);
  }

  function removeFile() {
    setFile(null); setStatus("idle"); setError(""); setMeta(null); setProgress(null);
    if (picker.current) picker.current.value = "";
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (status === "success") { enterWorkspace(); return; }
    if (!file || status === "uploading") return;
    setStatus("uploading"); setError(""); setProgress(0); setPhase("sending");
    try {
      const uploaded = await uploadDataset(file, (p) => { setProgress(p); if (p >= 1) setPhase("processing"); });
      setSelectedDataset(uploaded.id);   // only after the server confirmed success
      refreshDatasets();                  // the switcher in the workspace shows the new file
      setMeta(extractMeta(uploaded.data));
      setStatus("success");
      later(() => enterWorkspace(), reduced ? 300 : 1300);
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "Upload failed.");
    }
  }

  const stage = { idle: "idle", selected: "ready", error: "ready", uploading: "working", success: "done" }[status];
  const busy = status === "uploading" || status === "success";
  const cta = { idle: "Analyze My Dataset", selected: "Analyze My Dataset", error: "Try again", uploading: phase === "processing" ? "Processing…" : "Uploading…", success: "Open workspace" }[status];
  const live = { idle: "", selected: `${file?.name} selected.`, uploading: phase === "processing" ? "Processing on the server." : "Uploading.", success: "Dataset ready. Opening the workspace.", error: error }[status];

  return (
    <>
      <Topbar title="Upload data" actions={<Link className="btn btn--ghost btn--sm" to="/start">All options</Link>} />
      <main className="page-scroll">
        <div className={`upload-page${leaving ? " is-leaving" : ""}`}>
          <div className="upload-main">
            <section className="upload-story" aria-labelledby="upload-title">
              <div className="story-copy">
                <h2 id="upload-title">Every dataset has a story worth discovering.</h2>
                <p>Upload your data and explore the patterns, relationships, and insights hidden within it.</p>
              </div>
              <StoryConstellation stage={stage} dragging={dragging} />
            </section>

            <section className="upload-panel" aria-labelledby="panel-title">
              <div className="panel-inner">
                <header className="panel-head">
                  <h2 id="panel-title">Upload your dataset</h2>
                  <p>Add a CSV file to begin. You’ll enter the workspace as soon as the server confirms it’s ready.</p>
                </header>

                <form onSubmit={handleSubmit} noValidate>
                  <input ref={picker} type="file" accept=".csv,text/csv" hidden tabIndex={-1} onChange={(e) => { selectFile(e.target.files?.[0]); e.target.value = ""; }} />
                  {file ? (
                    <DatasetCard file={file} status={status} progress={progress} phase={phase} headerCols={headerCols} meta={meta} onRemove={removeFile} onChange={() => picker.current?.click()} />
                  ) : (
                    <DropZone dragging={dragging} onOpen={() => picker.current?.click()} onDragState={setDragging} onDropFile={selectFile} />
                  )}

                  {error && <div className="inline-alert" role="alert"><Icon name="alertcircle" size={18} /><span>{error}</span></div>}
                  <p className="sr-only" aria-live="polite">{live}</p>

                  <button type="submit" className="btn btn--primary btn--lg btn--block panel-cta" data-loading={status === "uploading" || undefined}
                    disabled={(!file && status !== "success") || status === "uploading"}>
                    {status === "uploading" && <span className="spinner" aria-hidden="true" />}
                    {cta}{status !== "uploading" && <Icon name="arrow" size={18} />}
                  </button>
                </form>

                <p className="panel-foot">Already have a dataset? <Link to="/workspace">Open the workspace</Link></p>
              </div>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
