// Repair common LLM table formatting without changing ordinary prose or code.
const isPipeRow = (line) => /^\s*\|.*\|\s*$/.test(line);
const isSeparator = (line) => {
  const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
  return cells.length > 1 && cells.every((cell) => /^\s*:?-{3,}:?\s*$/.test(cell));
};
const isHeader = (line) => line.includes("|") && !isSeparator(line);

export function normalizeMarkdown(value) {
  let text = String(value ?? "").replace(/\r\n?/g, "\n");
  // Some providers double-escape newlines. Only decode when a table is evident.
  if (!text.includes("\n") && text.includes("\\n")) {
    const decoded = text.replace(/\\r\\n|\\n/g, "\n");
    const lines = decoded.split("\n");
    if (lines.some((line, i) => i > 0 && isSeparator(line) && isHeader(lines[i - 1]))) text = decoded;
  }
  // LLMs occasionally wrap an entire Markdown answer in a markdown code fence.
  const wrapper = text.trim().match(/^```(?:markdown|md)\s*\n([\s\S]*?)\n```$/i);
  if (wrapper) text = wrapper[1];
  // Unwrap a fenced table only when all nonempty lines form a pipe table.
  text = text.replace(/^```(?:markdown|md)?[ \t]*\n([\s\S]*?)\n```[ \t]*$/gm, (full, inner) => {
    const lines = inner.trim().split("\n");
    return lines.length >= 2 && isHeader(lines[0]) && isSeparator(lines[1]) && lines.slice(2).every(isPipeRow)
      ? `\n${inner.trim()}\n` : full;
  });
  const lines = text.split("\n");
  const result = [];
  let fence = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const marker = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length) fence = null;
      result.push(line);
      continue;
    }
    if (!fence && isHeader(line) && i + 1 < lines.length && isSeparator(lines[i + 1])) {
      if (result.length && result.at(-1).trim()) result.push("");
      result.push(line.trim(), lines[++i].trim());
      while (i + 1 < lines.length && isPipeRow(lines[i + 1])) result.push(lines[++i].trim());
      if (i + 1 < lines.length && lines[i + 1].trim()) result.push("");
    } else result.push(line);
  }
  return result.join("\n");
}
