import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../Icons";
import DatasetMark from "../DatasetMark";
import RecommendationCard from "./RecommendationCard";
import YraMarkdown from "./YraMarkdown";
import YraTable from "./YraTable";
import { askAssistant } from "../../services/api";

import "../../styles/assistant.css";

/* Yra: floating Dashboard Assistant. It recommends visualizations without
   creating charts. The conversation is persisted separately from the BI chat. */
const T = {
  open: "Ouvrir l’assistant Yra",
  close: "Fermer l’assistant",
  title: "Yra",
  subtitle: "Dashboard Assistant",
  hint: "Besoin d’aide pour votre dashboard ?",
  greeting: "Bonjour, je suis Yra, votre assistant dashboard.",
  intro: "Je vous recommande les visualisations les plus pertinentes pour vos données et vous aide à préparer votre dashboard.",
  noDataset: "Aucun dataset sélectionné",
  selectDataset: "Sélectionnez un dataset pour obtenir des recommandations.",
  placeholder: "Demandez une recommandation à Yra…",
  send: "Envoyer",
  analyzing: "Yra analyse votre question…",
  newChat: "Nouvelle conversation",
  retry: "Réessayer",
  disclaimer: "Les recommandations de l’IA peuvent nécessiter une vérification.",
  suggestions: ["Quels graphiques choisir ?", "Recommande-moi un dashboard", "Comment visualiser les tendances ?"],
};
const HINT_KEY = "insyra.yra.hint";
let nextId = 1;

export default function YraAssistant({ dataset = "", datasetName = "", onSelectRecommendation, initialConversation = null }) {
  const panelId = useId();
  const [open, setOpen] = useState(Boolean(initialConversation));
  const [hint, setHint] = useState(false);
  const [messages, setMessages] = useState(() => (initialConversation?.turns || []).flatMap(t => [
    {id:nextId++,role:"user",content:t.question},
    {id:nextId++,role:"assistant",content:t.response.message,datasetId:t.dataset_id,recommendations:t.response.recommendations||[],responseType:t.response.response_type,table:t.response.table}
  ]));
  const conversationId = useRef(initialConversation?.id || crypto.randomUUID());
  const [selected, setSelected] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const launcher = useRef(null);
  const input = useRef(null);
  const body = useRef(null);
  const lastQuestion = useRef("");
  const pending = useRef(false);

  // One-time discreet hint next to the icon.
  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem(HINT_KEY) === "1"; } catch { /* ignore */ }
    if (seen) return undefined;
    const show = setTimeout(() => setHint(true), 1600);
    const hide = setTimeout(() => setHint(false), 9000);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, []);

  const toggle = useCallback(() => {
    setOpen((o) => !o);
    setHint(false);
    try { sessionStorage.setItem(HINT_KEY, "1"); } catch { /* ignore */ }
  }, []);

  useEffect(() => { if (open) requestAnimationFrame(() => input.current?.focus()); }, [open]);

  // New answers start at their top; questions and loading scroll to the end.
  useEffect(() => {
    const el = body.current;
    if (!el || !open) return;
    const last = messages[messages.length - 1];
    if (last?.role === "assistant" && !loading) el.querySelector('[data-last="true"]')?.scrollIntoView({ block: "start", behavior: "smooth" });
    else el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, loading, open]);

  // Auto-growing textarea.
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text, open]);

  const ask = useCallback(async (raw, { echo = true } = {}) => {
    const q = raw.trim();
    if (!q || !dataset || pending.current) return;
    pending.current = true;
    lastQuestion.current = q;
    if (echo) {
      const userMessage = { id: nextId++, role: "user", content: q };
      setMessages((m) => [...m, userMessage]);
    }
    setText(""); setError(""); setLoading(true);
    try {
      // Dedicated endpoint and conversation; no BI response blocks.
      const res = await askAssistant(q, dataset, conversationId.current);

      const assistantMessage = {
        id: nextId++,
        role: "assistant",
        content: res.message,
        datasetId: dataset,
        recommendations: res.recommendations,
        responseType: res.response_type,
        table: res.table,
      };
      setMessages((m) => [...m, assistantMessage]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de joindre le serveur.");
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }, [dataset]);

  const close = useCallback(() => { setOpen(false); launcher.current?.focus(); }, []);

  // Escape closes the panel, unless another dialog is open.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) close(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  function onInputKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(text); }
  }
  function reset() {
    if (pending.current) return;
    conversationId.current = crypto.randomUUID();
    setMessages([]); setSelected([]); setError(""); setText("");
    lastQuestion.current = "";
    input.current?.focus();
  }

  // Selection is local to this assistant. An optional callback lets the future
  // dashboard builder consume a recommendation, its dataset and selection state.
  function toggleRecommendation(key, recommendation, datasetId) {
    const isSelected = !selected.includes(key);
    setSelected((items) => isSelected ? [...items, key] : items.filter((item) => item !== key));
    onSelectRecommendation?.(recommendation, datasetId, isSelected);
  }

  const canSend = Boolean(dataset) && !loading && text.trim().length > 0;
  const last = messages.length - 1;

  return createPortal(
    <>
      {hint && !open && <div className="yra-hint" role="status">{T.hint}</div>}

      <button ref={launcher} type="button" className="yra-launcher" data-open={open} aria-expanded={open} aria-controls={panelId}
        aria-label={open ? T.close : T.open} onClick={toggle}>
        <span className="yra-glyph" aria-hidden="true">
          <span className="yra-orbit"><i /></span>
          <Icon name={open ? "close" : "nodes"} size={20} />
        </span>
        <span className="yra-launcher-label">Yra</span>
      </button>

      {open && (
        <section id={panelId} className="yra-panel" role="dialog" aria-label={`${T.title}, ${T.subtitle}`}>
          <header className="yra-head">
            <span className="yra-avatar" aria-hidden="true"><Icon name="nodes" size={20} /></span>
            <div className="yra-head-text"><strong>{T.title}</strong><span>{T.subtitle}</span></div>
            {messages.length > 0 && (
              <button type="button" className="icon-btn" onClick={reset} disabled={loading} aria-label={T.newChat} title={T.newChat}><Icon name="plus" size={18} /></button>
            )}
            <button type="button" className="icon-btn" onClick={close} aria-label={T.close}><Icon name="close" size={18} /></button>
          </header>

          <div className="yra-ctx">
            <DatasetMark name={dataset ? datasetName || dataset : "none"} size={20} />
            <span title={datasetName || undefined}>{dataset ? datasetName || dataset : T.noDataset}</span>
          </div>

          <div className="yra-body" ref={body}>
            <div className="yra-msg is-yra">
              <span className="yra-avatar is-sm" aria-hidden="true"><Icon name="nodes" size={14} /></span>
              <div className="yra-bubble yra-greeting"><strong>{T.greeting}</strong><p>{T.intro}</p></div>
            </div>

            {!dataset && <p className="yra-dataset-notice" role="status">{T.selectDataset}</p>}

            {dataset && messages.length === 0 && !loading && (
              <ul className="yra-chips" aria-label="Suggestions">
                {T.suggestions.map((s) => <li key={s}><button type="button" className="chip-btn" onClick={() => ask(s)}>{s}</button></li>)}
              </ul>
            )}

            {messages.map((m, i) => m.role === "user" ? (
              <div key={m.id} className="yra-msg is-user" data-last={i === last && !loading}><div className="yra-bubble">{m.content}</div></div>
            ) : (
              <div key={m.id} className="yra-msg is-yra" data-last={i === last && !loading}>
                <span className="yra-avatar is-sm" aria-hidden="true"><Icon name="nodes" size={14} /></span>
                <div className="yra-answer">
                  {m.content.trim() && <div className="yra-bubble"><YraMarkdown>{m.content}</YraMarkdown></div>}
                  {m.responseType === "table" && m.table && <YraTable table={m.table} />}
                  {m.recommendations.length > 0 && (
                    <section className="yra-recommendations" aria-label="Visualisations recommandées">
                      <h3>Visualisations recommandées</h3>
                      {m.recommendations.map((recommendation, index) => {
                        const key = `${m.id}-${index}`;
                        return (
                          <RecommendationCard
                            key={key}
                            recommendation={recommendation}
                            selected={selected.includes(key)}
                            onSelect={() => toggleRecommendation(key, recommendation, m.datasetId)}
                          />
                        );
                      })}
                    </section>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="yra-msg is-yra" role="status" aria-live="polite">
                <span className="yra-avatar is-sm" aria-hidden="true"><Icon name="nodes" size={14} /></span>
                <div className="yra-bubble yra-typing"><span className="dots" aria-hidden="true"><i /><i /><i /></span>{T.analyzing}</div>
              </div>
            )}

            {error && (
              <div className="yra-error" role="alert">
                <Icon name="alertcircle" size={17} /><span>{error}</span>
                {lastQuestion.current && <button type="button" className="btn btn--secondary btn--sm" onClick={() => ask(lastQuestion.current, { echo: false })} disabled={loading || !dataset}>{T.retry}</button>}
              </div>
            )}
          </div>

          <form className="yra-form" onSubmit={(e) => { e.preventDefault(); if (canSend) ask(text); }}>
            <textarea ref={input} rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onInputKeyDown}
              placeholder={T.placeholder} aria-label={T.placeholder} disabled={loading || !dataset} />
            <button type="submit" className="btn btn--primary yra-send" disabled={!canSend} aria-label={T.send}><Icon name="send" size={18} /></button>
          </form>
          <p className="yra-foot">{T.disclaimer}</p>
        </section>
      )}
    </>,
    document.body
  );
}
