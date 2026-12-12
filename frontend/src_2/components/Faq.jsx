import { useState } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icons";

const items = [
  { q: "What is Insyra?", a: <p>Insyra is a web application for exploring CSV datasets. You upload a file, ask questions in plain language, and the assistant answers with metrics, tables and charts. It is currently a prototype.</p> },
  { q: "Do I need programming skills?", a: <p>No. You interact with your data through a conversation. There is no code to write to get statistics, tables or charts.</p> },
  { q: "What file formats are supported?", a: <p>CSV files only, for now. Other formats are not supported in this version.</p> },
  { q: "How does AI analyze my data?", a: <p>The AI assistant interprets your question and calls analysis tools on the selected dataset. Statistical results are computed by Python tools; the AI helps explore the data and present the results in a structured, readable form.</p> },
  { q: "Can I generate charts automatically?", a: <p>Yes. Depending on your question, the assistant can return interactive charts alongside metrics and tables. Not every chart type is supported yet.</p> },
  { q: "What happens to my uploaded datasets?", a: (
    <p>Your CSV is sent to the application’s backend, which processes it so the assistant can analyze it. Detailed information about retention, deletion and privacy has not been published yet. It will be documented in the <Link to="/privacy">Privacy Policy</Link> page, which is still in preparation. Until then, avoid uploading sensitive or confidential data.</p>
  ) },
];

export default function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <div className="faq-list">
      {items.map((it, i) => {
        const isOpen = open === i;
        return (
          <div className={`faq-item ${isOpen ? "open" : ""}`} key={it.q}>
            <h3>
              <button type="button" id={`faq-btn-${i}`} aria-expanded={isOpen} aria-controls={`faq-panel-${i}`}
                onClick={() => setOpen(isOpen ? -1 : i)}>
                <span>{it.q}</span>
                <Icon name="chevron" size={20} className="faq-chevron" />
              </button>
            </h3>
            <div className="faq-panel" id={`faq-panel-${i}`} role="region" aria-labelledby={`faq-btn-${i}`}>
              <div><div className="faq-answer">{it.a}</div></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
