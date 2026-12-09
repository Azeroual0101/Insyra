// Dataset helpers. Only reads what the backend actually returns; never invents values.
import { formatBytes } from "./format";

export function extractMeta(data) {
  if (!data || typeof data !== "object") return null;
  const src = data.dataset && typeof data.dataset === "object" ? { ...data, ...data.dataset } : data;
  const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : null);

  let rows = num(src.rows ?? src.row_count ?? src.n_rows ?? src.num_rows ?? src.nrows);
  let cols = num(src.n_columns ?? src.column_count ?? src.num_columns ?? src.ncols ?? src.n_cols);
  if (Array.isArray(src.shape) && src.shape.length === 2) {
    rows = rows ?? num(src.shape[0]);
    cols = cols ?? num(src.shape[1]);
  }

  let columns = [];
  const rawCols = src.columns ?? src.column_names ?? src.fields;
  if (Array.isArray(rawCols)) {
    columns = rawCols
      .map((c) => (typeof c === "string" ? { name: c } : c && typeof c === "object" ? { name: String(c.name ?? c.column ?? ""), dtype: c.dtype ?? c.type ?? undefined } : null))
      .filter((c) => c && c.name);
  } else if (rawCols && typeof rawCols === "object") {
    columns = Object.entries(rawCols).map(([name, dtype]) => ({ name, dtype: typeof dtype === "string" ? dtype : undefined }));
  }
  const dtypes = src.dtypes && typeof src.dtypes === "object" && !Array.isArray(src.dtypes) ? src.dtypes : null;
  if (dtypes) columns = (columns.length ? columns : Object.keys(dtypes).map((name) => ({ name }))).map((c) => ({ ...c, dtype: c.dtype ?? (typeof dtypes[c.name] === "string" ? dtypes[c.name] : undefined) }));

  if (cols === null && columns.length) cols = columns.length;

  const size = num(src.size_bytes ?? src.bytes ?? (typeof src.size === "number" ? src.size : null));
  const rawFormat = src.format ?? src.file_type ?? src.extension ?? src.mime_type;
  const format = typeof rawFormat === "string" && rawFormat ? rawFormat.replace(/^.*\//, "").replace(/^\./, "").toUpperCase() : null;

  if (rows === null && cols === null && !columns.length && size === null && !format) return null;
  return { rows, cols, columns, size, format };
}

export function datasetId(item) { return typeof item === "string" ? item : item?.id; }
export function datasetName(item) { return typeof item === "string" ? item : item?.name || item?.id; }

/* ------------------------------------------------------------------
   Imported datasets vs temporary results created by internal tools.
   The backend contract does not name a flag, so detection is layered and CONSERVATIVE
   (a user's file must never be hidden by mistake):
     1. explicit boolean flags,
     2. descriptive fields (kind / type / source / origin / category),
     3. strict id/name prefixes.
   Adjust the three constants below if your backend uses other conventions.
------------------------------------------------------------------- */
export const TEMP_FLAGS = ["temporary", "is_temporary", "is_temp", "temp", "ephemeral", "is_ephemeral", "generated", "is_generated", "derived", "is_derived"];
export const TEMP_FIELDS = ["kind", "type", "source", "origin", "category", "role", "created_by"];
export const TEMP_FIELD_PATTERN = /(temp|tmp|tool|generated|derived|intermediate|ephemeral)/i;
export const TEMP_NAME_PATTERN = /^(tmp|temp|tool|__)[_\-.:]?/i;
const IMPORTED_FIELD_PATTERN = /(upload|import|user)/i;

export function isTemporary(item) {
  if (item && typeof item === "object") {
    if (TEMP_FLAGS.some((k) => item[k] === true)) return true;
    for (const k of TEMP_FIELDS) {
      const v = item[k];
      if (typeof v === "string") {
        if (IMPORTED_FIELD_PATTERN.test(v)) return false;
        if (TEMP_FIELD_PATTERN.test(v)) return true;
      }
    }
  }
  const id = String(datasetId(item) ?? "");
  const name = String(datasetName(item) ?? "");
  return TEMP_NAME_PATTERN.test(id) || TEMP_NAME_PATTERN.test(name);
}

export function splitDatasets(list = []) {
  const imported = [], temporary = [];
  for (const item of list) (isTemporary(item) ? temporary : imported).push(item);
  return { imported, temporary };
}

// "very_long_quarterly_report_2025_final.csv" -> "very_long_quarterly…_final.csv"
export function middleTruncate(name = "", max = 34) {
  const s = String(name);
  if (s.length <= max) return s;
  const dot = s.lastIndexOf(".");
  const ext = dot > 0 && s.length - dot <= 6 ? s.slice(dot) : "";
  const stem = ext ? s.slice(0, dot) : s;
  const keepEnd = Math.min(8, Math.floor((max - ext.length) / 3));
  const keepStart = max - ext.length - keepEnd - 1;
  return `${stem.slice(0, keepStart)}…${stem.slice(stem.length - keepEnd)}${ext}`;
}

// Short, honest metadata line: only parts that are really known.
export function describeMeta(item) {
  const meta = extractMeta(item);
  const name = String(datasetName(item) ?? "");
  const ext = /\.([a-z0-9]{1,5})$/i.exec(name)?.[1]?.toUpperCase();
  const nf = new Intl.NumberFormat("en-US");
  return [
    meta?.rows != null && `${nf.format(meta.rows)} rows`,
    meta?.cols != null && `${nf.format(meta.cols)} cols`,
    meta?.format || ext,
    meta?.size != null && formatBytes(meta.size),
  ].filter(Boolean);
}
