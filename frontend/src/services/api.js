export const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function getDatasets() {
  const response = await authFetch(`${API}/api/datasets`);
  if (!response.ok) throw new Error(`Unable to load datasets (HTTP ${response.status}).`);
  const data = await response.json();
  const list = Array.isArray(data) ? data : data.datasets || [];
  if (!Array.isArray(list)) throw new Error("Invalid dataset list format.");
  return list;
}

// Same contract as before: uploadDataset(file) -> { id, data }.
// Optional onProgress(fraction 0..1) reports real bytes sent (uses XMLHttpRequest only when provided).
function sendForm(url, body, onProgress) {
  if (typeof onProgress !== "function") return authFetch(url, { method: "POST", body }).then(async (response) => ({ ok: response.ok, status: response.status, text: await response.text() }));
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    const token = getToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (event) => { if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total); };
    xhr.onload = () => {
      if (xhr.status === 401) expireToken(token);
      resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, text: xhr.responseText });
    };
    xhr.onerror = () => reject(new Error("Unable to reach the backend."));
    xhr.send(body);
  });
}

export async function uploadDataset(file, onProgress) {
  const body = new FormData();
  body.append("file", file);
  const response = await sendForm(`${API}/api/upload`, body, onProgress);
  let data;
  try { data = JSON.parse(response.text); }
  catch { throw new Error(`Invalid server response (HTTP ${response.status}).`); }
  if (!response.ok) {
    const detail = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail || data);
    throw new Error(detail || `Upload failed (HTTP ${response.status}).`);
  }
  // Expected contract: {dataset_id: "..."}. Other shapes accepted for compatibility.
  const id = data.dataset_id || data.id || data.dataset?.id;
  if (!id) throw new Error("Upload received, but the backend did not return a dataset_id.");
  return { id, data };
}

export async function askAgent(message, datasetId, conversationId) {
  const response = await authFetch(`${API}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, dataset_id: datasetId || null, ...(conversationId ? { conversation_id: conversationId } : {}) }),
  });
  let data;
  try { data = await response.json(); }
  catch { throw new Error(`Invalid server response (HTTP ${response.status}).`); }
  if (!response.ok) {
    const detail = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail || data);
    throw new Error(detail || `Agent error (HTTP ${response.status}).`);
  }
  const result = data?.final_response ?? data;
  if (!result || !["success", "partial", "error"].includes(result.status) ||
      !Array.isArray(result.blocks) || !Array.isArray(result.errors) ||
      !result.errors.every((e) => e && typeof e.message === "string" && typeof e.code === "string") ||
      !result.blocks.every(validBIBlock)) {
    throw new Error("Invalid structured BI response.");
  }
  return result;
}


const CHART_TYPES = ["bar", "line", "scatter", "histogram", "boxplot", "pie"];
const AGGREGATIONS = ["sum", "avg", "count", "min", "max", "none"];
const isCell = (v) => v === null || typeof v === "string" || typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v));
const validTable = (t) => Boolean(t && Array.isArray(t.columns) && t.columns.length &&
  t.columns.every((c) => typeof c === "string") && Array.isArray(t.rows) &&
  t.rows.every((r) => Array.isArray(r) && r.length === t.columns.length && r.every(isCell)));
function validBIBlock(b) {
  if (!b) return false;
  switch (b.type) {
    case "text": return typeof b.content === "string";
    case "metric": return typeof b.label === "string" && typeof b.value === "number" && Number.isFinite(b.value) && (b.unit == null || typeof b.unit === "string");
    case "table": return validTable(b);
    case "chart": return CHART_TYPES.includes(b.chart_type) && typeof b.title === "string" && typeof b.x_axis === "string" && typeof b.y_axis === "string" && Array.isArray(b.data) && b.data.every((r) => r && typeof r === "object" && !Array.isArray(r) && Object.values(r).every(isCell));
    default: return false;
  }
}

// Dedicated Dashboard Assistant contract, with optional typed table responses.
export async function askAssistant(message, datasetId, conversationId) {
  const response = await authFetch(`${API}/api/dashboard-assistant/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, dataset_id: datasetId || null, ...(conversationId ? { conversation_id: conversationId } : {}) }),
  });

  let data;
  try { data = await response.json(); }
  catch { throw new Error(`Réponse serveur invalide (HTTP ${response.status}).`); }
  if (!response.ok) {
    const detail = typeof data?.detail === "string" ? data.detail : JSON.stringify(data?.detail || data);
    throw new Error(detail || `Erreur du Dashboard Assistant (HTTP ${response.status}).`);
  }

  // Accept the direct contract and the existing optional response envelope.
  const result = data?.final_response ?? data;
  if (typeof result?.message !== "string") {
    throw new Error("La réponse doit contenir un message.");
  }
  if (!Array.isArray(result.recommendations)) {
    throw new Error("La réponse doit contenir une liste de recommandations.");
  }
  const valid = result.recommendations.every((rec) => rec &&
    typeof rec.title === "string" && CHART_TYPES.includes(rec.chart_type) &&
    AGGREGATIONS.includes(rec.aggregation) && typeof rec.reason === "string" &&
    (rec.x_axis == null || typeof rec.x_axis === "string") &&
    (rec.y_axis == null || typeof rec.y_axis === "string"));
  if (!valid) throw new Error("Une recommandation reçue est invalide.");

  // Legacy responses remain valid. New responses can explicitly carry a JSON table.
  const responseType = result.response_type ?? (result.table != null ? "table" :
    result.recommendations.length ? "recommendations" : "text");
  if (!["text", "table", "recommendations"].includes(responseType)) {
    throw new Error("Type de réponse du Dashboard Assistant inconnu.");
  }
  const table = result.table ?? null;
  if (responseType === "table" && table === null) {
    throw new Error("La réponse de type table doit contenir un tableau.");
  }
  if (table !== null && responseType !== "table") {
    throw new Error("Un tableau structuré nécessite le type de réponse table.");
  }
  if (table !== null) {
    if (!validTable(table) || (table.title != null && typeof table.title !== "string")) {
      throw new Error("Le tableau reçu du Dashboard Assistant est invalide.");
    }
  }

  if ((responseType === "recommendations" && !result.recommendations.length) ||
      (responseType === "text" && result.recommendations.length)) {
    throw new Error("Le type de réponse ne correspond pas aux recommandations.");
  }
  return { message: result.message, recommendations: result.recommendations,
    response_type: responseType, table };
}

const TOKEN_KEY = "insyra.session";
export function getToken() { return typeof sessionStorage === "undefined" ? null : sessionStorage.getItem(TOKEN_KEY); }
export function setToken(token) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}
function expireToken(token) {
  if (token && getToken() === token) {
    setToken(null);
    if (typeof window !== "undefined") window.dispatchEvent(new Event("insyra:expired"));
  }
}
async function authFetch(url, options = {}) {
  const token = getToken();
  const response = await fetch(url, { ...options, headers: { ...options.headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  if (response.status === 401) expireToken(token);
  return response;
}
async function requestJSON(path, method = "GET", data) {
  const response = await authFetch(`${API}${path}`, {method, ...(data ? {headers:{"Content-Type":"application/json"},body:JSON.stringify(data)} : {})});
  const result = await response.json();
  if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : (result.detail?.[0]?.msg || `HTTP ${response.status}`));
  return result;
}
export const loginUser = (data) => requestJSON("/api/auth/login", "POST", data);
export const registerUser = (data) => requestJSON("/api/auth/register", "POST", data);
export const getMe = () => requestJSON("/api/auth/me");
export const logoutUser = () => requestJSON("/api/auth/logout", "POST");
export const getConversations = () => requestJSON("/api/conversations").then(r => r.conversations);
export const getConversation = (id) => requestJSON(`/api/conversations/${encodeURIComponent(id)}`);
