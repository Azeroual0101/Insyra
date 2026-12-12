export const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function getDatasets() {
  const response = await fetch(`${API}/api/datasets`);
  if (!response.ok) throw new Error(`Unable to load datasets (HTTP ${response.status}).`);
  const data = await response.json();
  const list = Array.isArray(data) ? data : data.datasets || [];
  if (!Array.isArray(list)) throw new Error("Invalid dataset list format.");
  return list;
}

// Same contract as before: uploadDataset(file) -> { id, data }.
// Optional onProgress(fraction 0..1) reports real bytes sent (uses XMLHttpRequest only when provided).
function sendForm(url, body, onProgress) {
  if (typeof onProgress !== "function") return fetch(url, { method: "POST", body }).then(async (response) => ({ ok: response.ok, status: response.status, text: await response.text() }));
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (event) => { if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total); };
    xhr.onload = () => resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, text: xhr.responseText });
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

export async function askAgent(message, datasetId) {
  const response = await fetch(`${API}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, dataset_id: datasetId || null }),
  });
  let data;
  try { data = await response.json(); }
  catch { throw new Error(`Invalid server response (HTTP ${response.status}).`); }
  if (!response.ok) {
    const detail = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail || data);
    throw new Error(detail || `Agent error (HTTP ${response.status}).`);
  }
  const result = data.final_response ?? data;
  if (!Array.isArray(result.blocks)) throw new Error("The response must contain a blocks list.");
  return result;
}


// Dedicated Dashboard Assistant contract: message + recommendations.
export async function askAssistant(message, datasetId) {
  const response = await fetch(`${API}/api/dashboard-assistant/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, dataset_id: datasetId || null }),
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
    typeof rec.title === "string" && typeof rec.chart_type === "string" &&
    typeof rec.aggregation === "string" && typeof rec.reason === "string" &&
    (rec.x_axis == null || typeof rec.x_axis === "string") &&
    (rec.y_axis == null || typeof rec.y_axis === "string"));
  if (!valid) throw new Error("Une recommandation reçue est invalide.");

  return { message: result.message, recommendations: result.recommendations };
}
