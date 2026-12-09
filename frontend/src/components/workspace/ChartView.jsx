import {
  ResponsiveContainer, BarChart, LineChart, ScatterChart, PieChart,
  Bar, Line, Scatter, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatCompact, formatValue } from "../../utils/format";

export const CHART_COLORS = ["#6155F5", "#2BB6A3", "#F2A72B", "#E5548A", "#4F8CF7", "#A5B4FC"];
export const SUPPORTED = ["bar", "histogram", "line", "scatter", "pie"];

// Same schema resolution as before: x_axis / y_axis are keys of `data`.
export function resolveChart(block) {
  const values = Array.isArray(block.data) ? block.data : [];
  const keys = Object.keys(values[0] || {});
  const xKey = keys.includes(block.x_axis) ? block.x_axis : keys[0];
  const yKey = keys.includes(block.y_axis) ? block.y_axis : keys.find((k) => k !== xKey);
  const type = String(block.chart_type || "").toLowerCase();
  return { values, keys, xKey, yKey, type, renderable: values.length > 0 && !!xKey && !!yKey && SUPPORTED.includes(type) };
}

function Tip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      <strong>{label ?? payload[0].name}</strong>
      {payload.map((p, i) => (
        <div key={i}><i style={{ background: p.color || p.payload?.fill || CHART_COLORS[0] }} /><span>{p.name}</span><b className="num">{formatValue(p.value)}</b></div>
      ))}
    </div>
  );
}

const trunc = (v) => { const s = String(v); return s.length > 14 ? `${s.slice(0, 13)}…` : s; };

export default function ChartView({ block, animate = true }) {
  const { values, xKey, yKey, type, renderable } = resolveChart(block);
  if (!renderable) return null;
  const anim = { isAnimationActive: animate, animationDuration: 650, animationEasing: "ease-out" };
  const many = values.length > 8;
  const axis = { tick: { fill: "#6B7592", fontSize: 11.5 }, tickLine: false, axisLine: false };
  const grid = <CartesianGrid stroke="#E9ECF5" strokeDasharray="3 5" vertical={false} />;
  const xAxis = <XAxis dataKey={xKey} {...axis} interval={many ? "preserveStartEnd" : 0} minTickGap={10} tickFormatter={trunc} angle={many ? -30 : 0} textAnchor={many ? "end" : "middle"} height={many ? 58 : 30} />;
  const yAxis = <YAxis {...axis} width={54} tickFormatter={formatCompact} />;
  const margin = { top: 12, right: 16, left: 0, bottom: 4 };

  let chart;
  if (type === "bar" || type === "histogram") {
    chart = <BarChart data={values} margin={margin} barCategoryGap={type === "histogram" ? 2 : "22%"}>{grid}{xAxis}{yAxis}<Tooltip content={<Tip />} cursor={{ fill: "rgba(97,85,245,.07)" }} /><Bar dataKey={yKey} name={yKey} fill={CHART_COLORS[0]} radius={type === "histogram" ? [3, 3, 0, 0] : [6, 6, 0, 0]} maxBarSize={type === "histogram" ? undefined : 56} {...anim} /></BarChart>;
  } else if (type === "line") {
    chart = <LineChart data={values} margin={margin}>{grid}{xAxis}{yAxis}<Tooltip content={<Tip />} cursor={{ stroke: "#A5B4FC", strokeDasharray: "3 4" }} /><Line type="monotone" dataKey={yKey} name={yKey} stroke={CHART_COLORS[0]} strokeWidth={2.5} dot={{ r: 3, fill: "#fff", stroke: CHART_COLORS[0], strokeWidth: 2 }} activeDot={{ r: 5.5, fill: CHART_COLORS[0], stroke: "#fff", strokeWidth: 2 }} {...anim} /></LineChart>;
  } else if (type === "scatter") {
    chart = <ScatterChart margin={margin}><CartesianGrid stroke="#E9ECF5" strokeDasharray="3 5" /><XAxis type="number" dataKey={xKey} name={xKey} {...axis} tickFormatter={formatCompact} /><YAxis type="number" dataKey={yKey} name={yKey} {...axis} width={54} tickFormatter={formatCompact} /><Tooltip content={<Tip />} cursor={{ strokeDasharray: "3 4", stroke: "#A5B4FC" }} /><Scatter data={values} fill={CHART_COLORS[0]} fillOpacity={0.72} {...anim} /></ScatterChart>;
  } else {
    chart = <PieChart><Pie data={values} nameKey={xKey} dataKey={yKey} innerRadius="46%" outerRadius="76%" paddingAngle={2} stroke="#fff" strokeWidth={2} label={values.length <= 8 ? ({ name, percent }) => `${trunc(name)} ${Math.round(percent * 100)}%` : false} labelLine={values.length <= 8} {...anim}>{values.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie><Tooltip content={<Tip />} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: "#3B4566" }} /></PieChart>;
  }
  return <ResponsiveContainer width="100%" height="100%">{chart}</ResponsiveContainer>;
}
