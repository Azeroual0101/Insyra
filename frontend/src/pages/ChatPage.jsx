import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDataset } from "../context/DatasetContext";
import { useLocation } from "react-router-dom";
import { askAgent, getConversation } from "../services/api";
import Topbar from "../components/shell/Topbar";
import DatasetSwitcher from "../components/workspace/DatasetSwitcher";
import Welcome, { SUGGESTIONS } from "../components/workspace/Welcome";
import Composer from "../components/workspace/Composer";
import { AssistantMessage, DatasetDivider, Thinking, UserMessage } from "../components/workspace/Messages";
import Icon from "../components/Icons";
import useReducedMotion from "../hooks/useReducedMotion";
import { datasetId, datasetName } from "../utils/datasetMeta";
import "../styles/workspace.css";

let nextId = 1;
const QUICK = [
  { label: "Structure", prompt: SUGGESTIONS[0].prompt },
  { label: "Statistics", prompt: SUGGESTIONS[1].prompt },
  { label: "Missing values", prompt: SUGGESTIONS[2].prompt },
  { label: "Bar chart", prompt: SUGGESTIONS[3].prompt },
];

export default function ChatPage() {
  const { selectedDataset, setSelectedDataset, datasets, refreshDatasets } = useDataset();
  const location = useLocation();
  const reduced = useReducedMotion();
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef(null);
  const mainRef = useRef(null);
  const dockRef = useRef(null);
  const inputRef = useRef(null);
  const switcher = useRef(null);
  const lastQuestion = useRef("");
  const requestedId = new URLSearchParams(location.search).get("conversation");
  const conversationId = useRef(requestedId || crypto.randomUUID());
  const [restoring,setRestoring] = useState(Boolean(requestedId));
  const [restoreFailed,setRestoreFailed] = useState(false);
  const pending = useRef(false);

  const current = useMemo(() => datasets.find((d) => datasetId(d) === selectedDataset), [datasets, selectedDataset]);
  const selectedName = selectedDataset ? (current ? datasetName(current) : selectedDataset) : "";

  useEffect(() => {
    if (!requestedId) return;
    let active = true;
    getConversation(requestedId).then(c => {
      if (!active) return;
      if (c.kind !== "bi") throw new Error("Conversation incompatible.");
      setSelectedDataset(c.dataset_id || "");
      const list = []; let previous;
      for (const t of c.turns) {
        if (previous !== undefined && previous !== t.dataset_id) list.push({id:nextId++,role:"divider",dataset:t.dataset_name||""});
        list.push({id:nextId++,role:"user",content:t.question},{id:nextId++,role:"assistant",...t.response,dataset:t.dataset_name||""});
        previous=t.dataset_id;
      }
      setMessages(list);
    }).catch(e => {if(active){setError(e.message);setRestoreFailed(true);}}).finally(()=>{if(active)setRestoring(false);});
    return ()=>{active=false;};
  }, [requestedId,setSelectedDataset]);

  // Keep the scroll area clear of the floating composer.
  useEffect(() => {
    const dock = dockRef.current, main = mainRef.current;
    if (!dock || !main || !("ResizeObserver" in window)) return undefined;
    const ro = new ResizeObserver(() => main.style.setProperty("--dock-h", `${dock.offsetHeight}px`));
    ro.observe(dock);
    return () => ro.disconnect();
  }, []);

  // New reports start at their top (long answers aren't scrolled past); questions scroll to the end.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !messages.length) return;
    const behavior = reduced ? "auto" : "smooth";
    const last = messages[messages.length - 1];
    if (last.role === "assistant" && !loading) el.querySelector('[data-last="true"]')?.scrollIntoView({ behavior, block: "start" });
    else el.scrollTo({ top: el.scrollHeight, behavior });
  }, [messages, loading, reduced]);

  const ask = useCallback(async (raw, { echo = true } = {}) => {
    const text = raw.trim();
    if (!text || pending.current || restoring || restoreFailed) return;
    pending.current = true;
    lastQuestion.current = text;
    if (echo) setMessages((prev) => [...prev, { id: nextId++, role: "user", content: text }]);
    setQuestion(""); setError(""); setLoading(true);
    try {
      // Same payload as before: message + dataset_id (null when none selected).
      const response = await askAgent(text, selectedDataset, conversationId.current);
      setMessages((prev) => [...prev, { id: nextId++, role: "assistant", blocks: response.blocks, errors: response.errors || [], status: response.status, dataset: selectedName }]);
      refreshDatasets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reach the backend.");
    } finally { pending.current = false; setLoading(false); }
  }, [restoring, restoreFailed, selectedDataset, selectedName, refreshDatasets]);

  // Switching datasets never clears the conversation; a divider marks where the context changed.
  function selectDataset(id) {
    if (id === selectedDataset) return;
    setSelectedDataset(id);
    if (messages.length) {
      const item = datasets.find((d) => datasetId(d) === id);
      setMessages((prev) => [...prev, { id: nextId++, role: "divider", dataset: id ? (item ? datasetName(item) : id) : "" }]);
    }
  }

  const openDatasets = () => switcher.current?.open();
  const started = messages.some((m) => m.role !== "divider") || loading;
  const lastIndex = messages.length - 1;

  return (
    <>
      <Topbar>
        <h1 className="sr-only">Workspace</h1>
        <DatasetSwitcher ref={switcher} selected={selectedDataset} onSelect={selectDataset} />
      </Topbar>

      <main className="chat" ref={mainRef} aria-label="Workspace">
        <section className="chat-scroll" ref={scrollRef} aria-label="Conversation">
          {restoring && <p role="status">Chargement de la conversation…</p>}
          {!started && messages.length === 0 ? (
            <Welcome selected={selectedDataset} name={selectedName} dataset={current} onPick={(p) => ask(p)} onOpenDatasets={openDatasets} disabled={loading || restoring || restoreFailed} />
          ) : (
            <div className="thread">
              {messages.map((m, i) => {
                if (m.role === "divider") return <DatasetDivider key={m.id} dataset={m.dataset} />;
                const last = i === lastIndex && !loading;
                return m.role === "user" ? <UserMessage key={m.id} message={m} last={last} /> : <AssistantMessage key={m.id} message={m} last={last} />;
              })}
              {loading && <Thinking dataset={selectedName} />}
            </div>
          )}
        </section>

        <div className="composer-dock" ref={dockRef}>
          {error && (
            <div className="error-banner" role="alert">
              <Icon name="alertcircle" size={18} /><span>{error}</span>
              {lastQuestion.current && <button type="button" className="btn btn--secondary btn--sm" onClick={() => ask(lastQuestion.current, { echo: false })} disabled={loading || restoring || restoreFailed}><Icon name="refresh" size={15} />Retry</button>}
            </div>
          )}
          {started && !loading && (
            <ul className="quick" aria-label="Quick analyses">
              {QUICK.map((q) => <li key={q.label}><button type="button" className="chip-btn" onClick={() => ask(q.prompt)}>{q.label}</button></li>)}
            </ul>
          )}
          <Composer value={question} onChange={setQuestion} onSubmit={() => ask(question)} loading={loading || restoring || restoreFailed}
            selected={selectedDataset} name={selectedName} onOpenDatasets={openDatasets} inputRef={inputRef} />
        </div>
      </main>
    </>
  );
}
