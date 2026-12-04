/** Respons CSV dengan BOM agar Excel membaca UTF-8. Sel yang diawali = + - @ diberi petik agar tidak dibaca sebagai rumus. */
export function csv(filename: string, header: string[], rows: (string | number | null)[][]): Response {
  const cell = (v: string | number | null) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s) && typeof v === "string") s = `'${s}`;
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response("﻿" + body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"` } });
}
