import { Prisma } from "@prisma/client";
import type { Tx } from "@/lib/prisma";
import { conflict } from "@/lib/result";

/**
 * Mutasi stok OUT akibat BAST SIGNED. Dipanggil di dalam transaksi pemanggil (documents.signBast).
 * Mengunci baris saldo, menolak bila saldo kurang, mencatat mutasi dengan balance_after, lalu mengurangi saldo.
 * Idempoten: indeks unik `uq_stock_movement_bast_out` mencegah dua mutasi OUT untuk satu BAST.
 */
export async function recordStockOut(tx: Tx, a: { siteId: string; skuId: string; quantity: number; bastDocumentId: string; actorId: string }): Promise<{ balanceAfter: number }> {
  const bal = await tx.$queryRaw<{ id: string; quantity: number }[]>(Prisma.sql`
    SELECT id, quantity::float8 AS quantity FROM stock_balance WHERE site_id = ${a.siteId}::uuid AND sku_id = ${a.skuId}::uuid FOR UPDATE`);
  if (!bal[0]) throw conflict("Saldo stok untuk produk ini tidak ditemukan.");
  if (bal[0].quantity < a.quantity) throw conflict(`Stok tidak cukup untuk dipotong: saldo ${bal[0].quantity}, pengiriman ${a.quantity}.`);
  const after = bal[0].quantity - a.quantity;
  await tx.stock_movement.create({
    data: { stock_balance_id: bal[0].id, movement_type: "OUT", quantity: a.quantity, balance_after: after, bast_document_id: a.bastDocumentId, created_by: a.actorId, notes: "BAST ditandatangani" },
  });
  await tx.stock_balance.update({ where: { id: bal[0].id }, data: { quantity: after, updated_at: new Date() } });
  return { balanceAfter: after };
}
