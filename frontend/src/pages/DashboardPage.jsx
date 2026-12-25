import { Link, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { getConversation } from "../services/api";
import Topbar from "../components/shell/Topbar";
import YraAssistant from "../components/assistant/YraAssistant";
import Icon from "../components/Icons";
import DatasetMark from "../components/DatasetMark";
import { useDataset } from "../context/DatasetContext";
import { datasetId, datasetName } from "../utils/datasetMeta";
import "../styles/start.css";

// Provisional page: the dashboard builder does not exist yet, and this page says so plainly.
export default function DashboardPage() {
  const { selectedDataset, setSelectedDataset, datasets } = useDataset();
  const location = useLocation(); const conversation = new URLSearchParams(location.search).get("conversation");
  const [restored,setRestored]=useState(null); const [restoreError,setRestoreError]=useState("");
  useEffect(()=>{let active=true;setRestoreError("");setRestored(null);if(conversation)getConversation(conversation).then(c=>{if(!active)return;if(c.kind!=="assistant")throw new Error("Conversation incompatible.");setSelectedDataset(c.dataset_id||"");setRestored(c);}).catch(e=>active&&setRestoreError(e.message));return()=>{active=false;};},[conversation,setSelectedDataset]);
  const current = datasets.find((d) => datasetId(d) === selectedDataset);
  const name = selectedDataset ? (current ? datasetName(current) : selectedDataset) : "";

  return (
    <>
      <Topbar title="Dashboards" actions={<Link className="btn btn--ghost btn--sm" to="/start">All options</Link>} />
      <main className="page-scroll">
        <section className="soon-card" aria-labelledby="soon-title">
          <span className="badge">Coming soon</span>
          <span className="soon-icon"><Icon name="chart" size={26} /></span>
          <h2 id="soon-title">Dashboards are not available yet</h2>
          <p>This is where you will trace charts from your dataset and assemble them into a dashboard. The feature is not built yet, so nothing can be created here for now.</p>
          {name && <p className="soon-ds"><DatasetMark name={name} size={26} /><span>Your selected dataset, <strong title={name}>{name}</strong>, stays available in the chat.</span></p>}
          <div className="soon-actions">
            <Link className="btn btn--primary" to="/workspace"><Icon name="message" size={18} />Chat with Yra instead</Link>
            <Link className="btn btn--secondary" to="/start">Back to start</Link>
          </div>
        </section>
      </main>
      {/* A new dataset starts a fresh local assistant session. */}
      {restoreError && <p role="alert" className="auth-error">{restoreError}</p>}
      {(!conversation || (restored?.id===conversation && restored.dataset_id===selectedDataset)) && <YraAssistant key={`${selectedDataset}:${conversation||"new"}`} dataset={selectedDataset} datasetName={name} initialConversation={restored?.id===conversation?restored:null}/>}
    </>
  );
}
