// Setelah `prisma db pull`: tambahkan @@unique pada subtipe dokumen (FK komposit) agar skema valid.
import { readFileSync, writeFileSync } from "node:fs";
const f = "prisma/schema.prisma";
let s = readFileSync(f, "utf8");
for (const m of ["bast", "delivery_order", "loading_order", "spp"]) {
  const re = new RegExp(`(model ${m} \\{[\\s\\S]*?)\\n\\}`);
  s = s.replace(re, (all, body) =>
    body.includes("@@unique([document_id, doc_type])") ? all : `${body}\n  @@unique([document_id, doc_type])\n}`);
}
writeFileSync(f, s);
