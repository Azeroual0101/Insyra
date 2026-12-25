import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getConversations } from "../services/api";
import { useDataset } from "../context/DatasetContext";
import Topbar from "../components/shell/Topbar";
import Icon from "../components/Icons";
import "../styles/auth.css";
export default function HistoryPage() {
  const [items,setItems]=useState([]); const [loading,setLoading]=useState(true); const [error,setError]=useState(""); const [kind,setKind]=useState("all");
  const navigate=useNavigate(); const {setSelectedDataset}=useDataset();
  useEffect(()=>{let active=true;getConversations().then(v=>active&&setItems(v)).catch(e=>active&&setError(e.message)).finally(()=>active&&setLoading(false));return()=>{active=false;};},[]);
  function resume(item){setSelectedDataset(item.dataset_id||"");navigate(`${item.kind==="bi"?"/workspace":"/dashboard"}?conversation=${encodeURIComponent(item.id)}`);}
  const visible=items.filter(x=>kind==="all"||x.kind===kind);
  return <><Topbar title="Historique"/><main className="page-scroll"><section className="history-list"><h1>Vos conversations</h1><p>Retrouvez et reprenez les échanges enregistrés sur votre compte.</p><div className="history-filters">{[["all","Toutes"],["bi","Chat BI"],["assistant","Dashboard Assistant"]].map(([v,l])=><button key={v} className={`btn btn--sm ${kind===v?"btn--primary":"btn--secondary"}`} onClick={()=>setKind(v)} aria-pressed={kind===v}>{l}</button>)}</div>
    {loading?<p role="status">Chargement…</p>:error?<p role="alert" className="auth-error">{error}</p>:visible.length===0?<p>Aucune conversation enregistrée.</p>:visible.map(item=><button key={item.id} className="history-item" onClick={()=>resume(item)}><Icon name="message" size={22}/><div><strong>{item.title}</strong><small>{item.kind==="bi"?"Chat BI":"Dashboard Assistant"} · {new Date(item.updated_at*1000).toLocaleString()}</small></div></button>)}
  </section></main></>;
}
