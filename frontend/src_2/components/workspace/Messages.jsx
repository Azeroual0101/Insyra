import { useEffect, useState } from "react";
import Icon from "../Icons";
import DatasetMark from "../DatasetMark";
import { ResponseBody } from "./Blocks";
import { blocksToText, copyText } from "../../utils/exportTools";

const OK = ["success", "ok", "completed", "complete", "done"];

export function DatasetDivider({ dataset }) {
  const label = dataset ? <>Now analyzing <strong title={dataset}>{dataset}</strong></> : "Working without a dataset";
  return <div className="thread-divider" role="separator"><span>{label}</span></div>;
}

export function UserMessage({ message, last }) {
  return (
    <article className="msg msg-user" data-last={last}>
      <span className="msg-node" aria-hidden="true" />
      <div className="msg-body"><span className="msg-who">You</span><div className="user-text">{message.content}</div></div>
    </article>
  );
}

export function AssistantMessage({ message, last }) {
  const [copied, setCopied] = useState("");
  const status = message.status ? String(message.status) : "";
  const hasText = (message.blocks || []).length > 0;

  async function copy() {
    const ok = await copyText(blocksToText(message.blocks));
    setCopied(ok ? "Copied" : "Copy failed");
    setTimeout(() => setCopied(""), 1800);
  }

  return (
    <article className="msg msg-assistant" data-last={last}>
      <span className="msg-node is-answer" aria-hidden="true" />
      <div className="report">
        <header className="report-head">
          <span className="report-mark"><Icon name="nodes" size={16} /></span>
          <strong>Insyra</strong>
          {message.dataset && <span className="report-ds" title={message.dataset}><DatasetMark name={message.dataset} size={16} /><span>{message.dataset}</span></span>}
          {status && !OK.includes(status.toLowerCase()) && <span className="status-chip">{status}</span>}
          <button type="button" className="btn btn--secondary btn--sm tool-btn push" onClick={copy} disabled={!hasText} aria-label="Copy response">
            <Icon name={copied === "Copied" ? "check" : "copy"} size={16} /><span aria-live="polite">{copied || "Copy"}</span>
          </button>
        </header>
        <ResponseBody blocks={message.blocks} errors={message.errors} />
      </div>
    </article>
  );
}

export function Thinking({ dataset }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => { const t = setInterval(() => setSecs((s) => s + 1), 1000); return () => clearInterval(t); }, []);
  return (
    <article className="msg msg-assistant is-thinking" data-last="true" role="status" aria-live="polite">
      <span className="msg-node is-answer pulse" aria-hidden="true" />
      <div className="report">
        <header className="report-head">
          <span className="report-mark"><Icon name="nodes" size={16} /></span>
          <strong>Insyra</strong>
          <span className="thinking-label">Analyzing your question{dataset ? ` on ${dataset}` : ""}…</span>
          <span className="thinking-time num push">{secs}s</span>
        </header>
        <div className="thinking-body" aria-hidden="true">
          <svg className="think-glyph" width="46" height="30" viewBox="0 0 46 30"><path d="M5 22 18 8l12 9 11-12" /><circle cx="5" cy="22" r="3" /><circle cx="18" cy="8" r="3" /><circle cx="30" cy="17" r="3" /><circle cx="41" cy="5" r="3" /></svg>
          <div className="skeleton"><i /><i /><i /></div>
        </div>
      </div>
    </article>
  );
}
