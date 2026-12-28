import fs from "node:fs";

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

export function loadJobOffersFromCsv(csvPath: string): JobOffer[] {
  const raw = fs.readFileSync(csvPath, "utf-8").replace(/^\uFEFF/, "");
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
      url: (r[idx("url")] ?? "").trim(),
      estado: (r[idx("estado")] ?? "").trim(),
      contacto: (r[idx("contacto")] ?? "").trim(),
      notas: (r[idx("notas")] ?? "").trim(),
      ajuste: (r[idx("ajuste")] ?? "").trim(),
      fecha_publicacion: (r[idx("fecha_publicacion")] ?? "").trim(),
    }));
}
