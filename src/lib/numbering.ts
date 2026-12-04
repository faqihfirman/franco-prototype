import type { Tx } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

const ALLOWED = new Set([
  "purchase_order.po_number", "sales_order.so_number", "document.doc_number", "invoice.invoice_number",
]);

/**
 * Nomor berikutnya berformat PREFIX-TAHUN-NNNN. Memakai advisory lock transaksi agar dua permintaan
 * bersamaan tidak mendapat nomor sama. `extra` membatasi baris (misal doc_type).
 */
export async function nextNumber(tx: Tx, prefix: string, tableCol: string, extra?: Prisma.Sql): Promise<string> {
  if (!ALLOWED.has(tableCol)) throw new Error("Kolom penomoran tidak dikenal");
  const [table, col] = tableCol.split(".");
  const year = new Date().getUTCFullYear();
  const like = `${prefix}-${year}-%`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${prefix}))`;
  const rows = await tx.$queryRaw<{ n: number }[]>(Prisma.sql`
    SELECT COALESCE(MAX(substring(${Prisma.raw(col)} from '(\\d+)$')::int), 0) AS n
    FROM ${Prisma.raw(table)} WHERE ${Prisma.raw(col)} LIKE ${like} AND ${extra ?? Prisma.sql`TRUE`}`);
  return `${prefix}-${year}-${String((rows[0]?.n ?? 0) + 1).padStart(4, "0")}`;
}
