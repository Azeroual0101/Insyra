// Reads the header line of a local CSV file (first 64 KB only). This is real data from the user's own file.
function splitLine(line, delimiter) {
  const out = []; let cur = ""; let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted; }
    else if (ch === delimiter && !quoted) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

function detectDelimiter(line) {
  let best = ",", bestCount = 0;
  for (const d of [",", ";", "\t", "|"]) {
    let quoted = false, count = 0;
    for (const ch of line) { if (ch === '"') quoted = !quoted; else if (ch === d && !quoted) count++; }
    if (count > bestCount) { best = d; bestCount = count; }
  }
  return best;
}

export async function readCsvHeader(file) {
  try {
    const text = (await file.slice(0, 64 * 1024).text()).replace(/^\uFEFF/, "");
    const nl = text.search(/\r?\n/);
    if (nl === -1 && file.size > 64 * 1024) return null;
    const first = nl === -1 ? text : text.slice(0, nl);
    if (!first.trim()) return null;
    const cols = splitLine(first, detectDelimiter(first)).slice(0, 300);
    return cols.length ? cols.map((c) => c || "(unnamed)") : null;
  } catch { return null; }
}
