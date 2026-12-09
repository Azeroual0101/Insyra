import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDataset } from "../context/DatasetContext";
import { useShell } from "../context/ShellContext";
import { askAgent } from "../services/api";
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
  const { selectedDataset, setSelectedDataset, datasets } = useDataset();
  const { newChatNonce } = useShell();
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
  const seenNonce = useRef(newChatNonce);

  const current = useMemo(() => datasets.find((d) => datasetId(d) === selectedDataset), [datasets, selectedDataset]);
  const selectedName = selectedDataset ? (current ? datasetName(current) : selectedDataset) : "";

  // "New conversation" can be triggered from the sidebar (outside this page).
  useEffect(() => {
    if (seenNonce.current === newChatNonce) return;
    seenNonce.current = newChatNonce;
    setMessages([]); setError(""); setQuestion("");
    inputRef.current?.focus();
  }, [newChatNonce]);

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
    if (!text || loading) return;
    lastQuestion.current = text;
    if (echo) setMessages((prev) => [...prev, { id: nextId++, role: "user", content: text }]);
    setQuestion(""); setError(""); setLoading(true);
    try {
      // Same payload as before: message + dataset_id (null when none selected).
      const response = await askAgent(text, selectedDataset);
      setMessages((prev) => [...prev, { id: nextId++, role: "assistant", blocks: response.blocks, errors: response.errors || [], status: response.status, dataset: selectedName }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reach the backend.");
    } finally { setLoading(false); }
  }, [loading, selectedDataset, selectedName]);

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
          {!started && messages.length === 0 ? (
            <Welcome selected={selectedDataset} name={selectedName} dataset={current} onPick={(p) => ask(p)} onOpenDatasets={openDatasets} disabled={loading} />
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
              {lastQuestion.current && <button type="button" className="btn btn--secondary btn--sm" onClick={() => ask(lastQuestion.current, { echo: false })} disabled={loading}><Icon name="refresh" size={15} />Retry</button>}
            </div>
          )}
          {started && !loading && (
            <ul className="quick" aria-label="Quick analyses">
              {QUICK.map((q) => <li key={q.label}><button type="button" className="chip-btn" onClick={() => ask(q.prompt)}>{q.label}</button></li>)}
            </ul>
          )}
          <Composer value={question} onChange={setQuestion} onSubmit={() => ask(question)} loading={loading}
            selected={selectedDataset} name={selectedName} onOpenDatasets={openDatasets} inputRef={inputRef} />
        </div>
      </main>
    </>
  );
}
