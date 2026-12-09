import { formatValue } from "./format";

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove(); return ok;
    } catch { return false; }
  }
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const csvCell = (v) => { const s = v === null || v === undefined ? "" : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function tableToCsv(columns, rows) {
  return [columns, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
}

export function downloadCsv(columns, rows, name = "insyra-table") {
  download(new Blob(["\uFEFF" + tableToCsv(columns, rows)], { type: "text/csv;charset=utf-8" }), `${safeName(name)}.csv`);
}

export const safeName = (s) => (String(s || "insyra").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "insyra");

// Serialises the rendered Recharts <svg> to a PNG (2x, white background).
export function downloadChartPng(container, name = "insyra-chart") {
  return new Promise((resolve, reject) => {
    const svg = container?.querySelector("svg.recharts-surface");
    if (!svg) { reject(new Error("No chart to export")); return; }
    const { width, height } = svg.getBoundingClientRect();
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", width); clone.setAttribute("height", height);
    clone.style.fontFamily = "Inter, Arial, sans-serif";
    const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    bg.setAttribute("width", "100%"); bg.setAttribute("height", "100%"); bg.setAttribute("fill", "#ffffff");
    clone.insertBefore(bg, clone.firstChild);
    const src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    const img = new Image();
    img.onload = () => {
      const scale = 2, canvas = document.createElement("canvas");
      canvas.width = width * scale; canvas.height = height * scale;
      const ctx = canvas.getContext("2d"); ctx.scale(scale, scale); ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => { if (!blob) { reject(new Error("Export failed")); return; } download(blob, `${safeName(name)}.png`); resolve(); }, "image/png");
    };
    img.onerror = () => reject(new Error("Export failed"));
    img.src = src;
  });
}

// Plain-text version of a response (what "Copy response" puts on the clipboard).
export function blocksToText(blocks = []) {
  return blocks.map((b) => {
    const kind = String(b?.type ?? "").toLowerCase().replace(/block$/, "");
    if (kind === "text") return String(b.content ?? "");
    if (kind === "metric") return `${b.label}: ${formatValue(b.value)}${b.unit ? ` ${b.unit}` : ""}`;
    if (kind === "table") return [(b.columns || []).join("\t"), ...(b.rows || []).map((r) => r.map((c) => (c === null || c === undefined ? "" : c)).join("\t"))].join("\n");
    if (kind === "chart") return `[Chart] ${b.title || ""} (${b.chart_type || "chart"})`;
    return "";
  }).filter(Boolean).join("\n\n");
}
