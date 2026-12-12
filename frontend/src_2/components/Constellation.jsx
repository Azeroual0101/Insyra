import { useEffect, useRef } from "react";

/* ------------------------------------------------------------------
   Data Constellations — the shared visual motif.
   StoryConstellation: scattered points that organise into a chart as the
   user's data arrives (stage: idle → ready → working → done). Pure CSS motion.
   AmbientConstellation: quiet static backdrop for the workspace welcome.
------------------------------------------------------------------- */

const W = 420, H = 340, CX = 210, CY = 170, N = 18;

function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

// Idle: points scattered around the logo. Ready: two orbits around it.
const scatter = (() => {
  const r = rng(11), pts = [];
  while (pts.length < N) {
    const x = 22 + r() * (W - 44), y = 18 + r() * (H - 36);
    const dx = (x - CX) / 112, dy = (y - CY) / 66;
    if (dx * dx + dy * dy < 1) continue; // keep the centre free for the logo
    pts.push({ x, y });
  }
  return pts;
})();

const OUTER = 12, R_OUT = 140, R_IN = 95;
const orbit = Array.from({ length: N }, (_, i) => {
  const outer = i < OUTER, k = outer ? i : i - OUTER, n = outer ? OUTER : N - OUTER;
  const a = (k / n) * Math.PI * 2 + (outer ? -Math.PI / 2 : -Math.PI / 6);
  const r = outer ? R_OUT : R_IN;
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
});

const scatterLinks = (() => {
  const out = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const d = Math.hypot(scatter[i].x - scatter[j].x, scatter[i].y - scatter[j].y);
    if (d < 96) out.push([i, j, d]);
  }
  return out.slice(0, 26);
})();

// Sparks leave the logo's edge. Idle: random directions. Ready+: each one travels to its orbit point.
const sparks = Array.from({ length: N }, (_, i) => {
  const r = rng(100 + i);
  const a = (i / N) * Math.PI * 2 + (r() - 0.5) * 0.35;
  const dist = 120 + r() * 50;
  return {
    x0: CX + Math.cos(a) * 66, y0: CY + Math.sin(a) * 22,
    tx: CX + Math.cos(a) * dist, ty: CY + Math.sin(a) * dist * 0.78,
    dur: 4 + r() * 3, delay: r() * 5,
  };
});

export function StoryConstellation({ stage = "idle", dragging = false }) {
  const ref = useRef(null);

  // Gentle pointer parallax: sets two CSS variables, no re-render, no animation loop.
  useEffect(() => {
    const el = ref.current;
    const host = el?.closest(".upload-story");
    if (!el || !host || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const onMove = (e) => {
      const r = host.getBoundingClientRect();
      el.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      el.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    };
    const onLeave = () => { el.style.setProperty("--px", 0); el.style.setProperty("--py", 0); };
    host.addEventListener("pointermove", onMove); host.addEventListener("pointerleave", onLeave);
    return () => { host.removeEventListener("pointermove", onMove); host.removeEventListener("pointerleave", onLeave); };
  }, []);

  return (
    <div ref={ref} className="constellation" data-stage={stage} data-drag={dragging ? "true" : "false"} aria-hidden="true">
      <div className="c-stage">
        <svg viewBox={`0 0 ${W} ${H}`} focusable="false">
          <g className="c-parallax">
            <g className="c-spin">
              <circle className="c-ring" cx={CX} cy={CY} r={R_OUT} />
              <circle className="c-ring" cx={CX} cy={CY} r={R_IN} />
              {orbit.map((o, i) => <line key={`sp${i}`} className="c-spoke" x1={CX} y1={CY} x2={o.x} y2={o.y} style={{ "--d": `${i * 40}ms` }} />)}
              {scatterLinks.map(([i, j, d]) => (
                <line key={`s${i}-${j}`} className="c-link" x1={scatter[i].x} y1={scatter[i].y} x2={scatter[j].x} y2={scatter[j].y} style={{ "--o": 1 - d / 110 }} />
              ))}
              {sparks.map((k, i) => (
                <circle key={`k${i}`} className="c-spark" r="1.8"
                  style={{ "--x0": `${k.x0}px`, "--y0": `${k.y0}px`, "--tx": `${k.tx}px`, "--ty": `${k.ty}px`, "--ox": `${orbit[i].x}px`, "--oy": `${orbit[i].y}px`, animationDuration: `${k.dur}s`, animationDelay: `${k.delay}s` }} />
              ))}
              {scatter.map((s, i) => (
                <g key={i} className="c-node" style={{ "--sx": s.x, "--sy": s.y, "--ox": orbit[i].x, "--oy": orbit[i].y, "--d": `${i * 28}ms` }}>
                  <g className="c-emit" style={{ "--ex": `${CX - s.x}px`, "--ey": `${CY - s.y}px`, animationDelay: `${150 + i * 70}ms` }}>
                    <circle className="c-halo" r="8" />
                    <circle className="c-dot" r={i % 5 === 0 ? 3.4 : 2.5}
                      style={{ "--fx": `${((i * 7) % 5) - 2}px`, "--fy": `${((i * 11) % 5) - 2}px`, "--fd": `${5 + (i % 4)}s` }} />
                  </g>
                </g>
              ))}
            </g>
          </g>
        </svg>
        <span className="c-ripple" /><span className="c-ripple r2" />
        <div className="c-logo">
          <div className="c-logo-in"><img src="/insyra-logo.png" alt="" /></div>
        </div>
      </div>
    </div>
  );
}

const AMB_NODES = [
  [40, 150], [96, 70], [170, 120], [236, 44], [318, 98], [392, 38], [470, 112], [548, 62], [84, 192], [262, 176], [436, 178], [572, 150],
];
const AMB_LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [0, 8], [2, 9], [4, 9], [6, 10], [7, 11], [10, 11], [1, 8]];

export function AmbientConstellation() {
  return (
    <div className="ambient" aria-hidden="true">
      <svg viewBox="0 0 612 220" preserveAspectRatio="xMidYMid slice" focusable="false">
        {AMB_LINKS.map(([a, b], i) => (
          <line key={i} className="a-link" x1={AMB_NODES[a][0]} y1={AMB_NODES[a][1]} x2={AMB_NODES[b][0]} y2={AMB_NODES[b][1]} style={{ "--d": `${i * 70}ms` }} />
        ))}
        {AMB_NODES.map(([x, y], i) => (
          <circle key={i} className="a-dot" cx={x} cy={y} r={i % 3 === 0 ? 3.2 : 2.3} style={{ "--d": `${i * 60}ms`, "--fd": `${6 + (i % 4)}s` }} />
        ))}
      </svg>
    </div>
  );
}
