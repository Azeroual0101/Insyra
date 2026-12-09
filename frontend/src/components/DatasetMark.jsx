import { useMemo } from "react";

// A tiny, deterministic "constellation" derived from the dataset name.
// Gives every dataset a recognisable identity without inventing any data.
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export default function DatasetMark({ name = "", size = 32, className = "" }) {
  const { pts, links } = useMemo(() => {
    let seed = hash(String(name) || "insyra") || 1;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const cols = 3, rows = 3;
    const cells = Array.from({ length: cols * rows }, (_, i) => i).sort(() => rnd() - 0.5).slice(0, 5).sort((a, b) => a - b);
    const pts = cells.map((c) => ({ x: 5 + (c % cols) * 7 + (rnd() - 0.5) * 3, y: 5 + Math.floor(c / cols) * 7 + (rnd() - 0.5) * 3, r: 1.1 + rnd() * 0.9 }));
    const links = pts.slice(1).map((p, i) => [pts[i], p]);
    return { pts, links };
  }, [name]);

  return (
    <svg className={`dataset-mark ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {links.map(([a, b], i) => <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />)}
      {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={p.r} />)}
    </svg>
  );
}
