import fs from "node:fs";
import path from "node:path";

const MAX_CSV_BYTES = 10 * 1024 * 1024; // 10 MB

export interface JobOffer {
  fecha: string;
  fuente: string;
  empresa: string;
  puesto: string;
  ubicacion: string;
  modalidad: string;
  url: string;
  estado: string;
  contacto: string;
  notas: string;
  ajuste: string;
  fecha_publicacion: string;
}

export function sanitizeHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export function resolveSafeCsvPath(candidatePath: string, allowedBaseDir: string): string {
  if (candidatePath.includes("\0")) {
    throw new Error("Acceso denegado: la ruta contiene caracteres inválidos.");
  }
  const resolvedBase = path.resolve(allowedBaseDir);
  const resolvedTarget = path.resolve(resolvedBase, candidatePath);
  const rel = path.relative(resolvedBase, resolvedTarget);
  if (rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    throw new Error("Acceso denegado: la ruta del CSV está fuera del directorio permitido.");
  }
  if (path.extname(resolvedTarget).toLowerCase() !== ".csv") {
    throw new Error("Acceso denegado: solo se permiten archivos con extensión .csv.");
  }
  return resolvedTarget;
}

export function parseCsvRows(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const next = content[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
        i++;
      } else if (ch === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function loadJobOffersFromCsv(csvPath: string, allowedBaseDir?: string): JobOffer[] {
  const baseDir = allowedBaseDir ?? path.dirname(path.resolve(csvPath));
  const safePath = resolveSafeCsvPath(csvPath, baseDir);

  if (!fs.existsSync(safePath)) {
    throw new Error(`No se encontró el archivo CSV configurado (${path.basename(safePath)}).`);
  }

  // Defend against symlinks pointing outside the allowed directory
  const realBase = fs.realpathSync(baseDir);
  const realTarget = fs.realpathSync(safePath);
  const realRel = path.relative(realBase, realTarget);
  if (realRel === ".." || realRel.startsWith(`..${path.sep}`) || path.isAbsolute(realRel)) {
    throw new Error("Acceso denegado: el archivo CSV apunta fuera del directorio permitido (symlink).");
  }

  const stats = fs.statSync(realTarget);
  if (!stats.isFile()) {
    throw new Error("La ruta indicada no es un archivo regular.");
  }
  if (stats.size > MAX_CSV_BYTES) {
    throw new Error(`El archivo CSV excede el límite máximo permitido (${MAX_CSV_BYTES / (1024 * 1024)} MB).`);
  }

  const raw = fs.readFileSync(realTarget, "utf-8").replace(/^\uFEFF/, "");
  const rows = parseCsvRows(raw);
  if (rows.length < 2) return [];

  const header = rows[0].map((h) => h.trim());
  const idx = (name: string) => header.indexOf(name);

  return rows
    .slice(1)
    .filter((r) => r.length >= 7 && r[idx("url")])
    .map((r) => ({
      fecha: (r[idx("fecha")] ?? "").trim(),
      fuente: (r[idx("fuente")] ?? "").trim(),
      empresa: (r[idx("empresa")] ?? "").trim(),
      puesto: (r[idx("puesto")] ?? "").trim(),
      ubicacion: (r[idx("ubicacion")] ?? "").trim(),
      modalidad: (r[idx("modalidad")] ?? "").trim(),
      url: sanitizeHttpUrl(r[idx("url")] ?? ""),
      estado: (r[idx("estado")] ?? "").trim(),
      contacto: (r[idx("contacto")] ?? "").trim(),
      notas: (r[idx("notas")] ?? "").trim(),
      ajuste: (r[idx("ajuste")] ?? "").trim(),
      fecha_publicacion: (r[idx("fecha_publicacion")] ?? "").trim(),
    }));
}
