import { z } from "zod";
import { zid } from "@/lib/zod-ids";
import { writeAudit } from "@/features/identity";
import { loadSoCore, setSoStatusTx } from "@/features/ordering";
import { nextNumber } from "@/lib/numbering";
import { prisma } from "@/lib/prisma";
import { bad, conflict, forbidden, notFound, run, type Paged, type Result } from "@/lib/result";
import { DT, NM, TS, assertUuid, needRole, pageOf, paged, q, raw, sql, where } from "@/lib/sql";
import { recordStockOut } from "./stock-out";
import type * as T from "./types";

/**
 * LO ISSUED yang SO-nya belum punya BAST SIGNED, untuk satu pasangan (site, SKU).
 * Dipakai untuk kolom "dialokasikan" dan pemeriksaan stok tersedia (`.agent/05-workflow.md` bagian 4).
 */
const allocatedSql = (siteId: string, skuId: string) => sql`
  COALESCE((SELECT sum(lo.quantity) FROM loading_order lo
    JOIN document d ON d.id = lo.document_id AND d.status = 'ISSUED'
    JOIN sales_order so ON so.id = d.sales_order_id AND so.site_id = ${siteId}::uuid
    WHERE EXISTS (SELECT 1 FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id
                  WHERE si.sales_order_id = so.id AND pi.sku_id = ${skuId}::uuid)
      AND NOT EXISTS (SELECT 1 FROM document b JOIN signature sg ON sg.document_id = b.id AND sg.status = 'SIGNED'
                      WHERE b.sales_order_id = so.id AND b.doc_type = 'BAST')), 0)::float8`;

const siteScope = (s: { role: string; siteId: string | null }, col: string) =>
  s.role === "FOREMAN" ? sql`${raw(col)} = ${s.siteId}::uuid` : sql`TRUE`;

// ---------- Baca ----------
export const stockReport = (f?: T.StockFilter): Promise<Result<T.StockRow[]>> =>
  run(async () => {
    const s = await needRole("FOREMAN", "MANAGEMENT");
    const conds = [siteScope(s, "sb.site_id")];
    if (f?.siteId) { assertUuid(f.siteId, "Site"); conds.push(sql`sb.site_id = ${f.siteId}::uuid`); }
    if (f?.skuId) { assertUuid(f.skuId, "SKU"); conds.push(sql`sb.sku_id = ${f.skuId}::uuid`); }
    const rows = await q<Omit<T.StockRow, "tersedia" | "belowMin">>(sql`
      SELECT sb.id AS "stockBalanceId", sb.site_id AS "siteId", st.name AS "siteName", sb.sku_id AS "skuId",
        k.code AS "skuCode", k.name AS "skuName", k.unit, ${NM("sb.quantity")} AS saldo,
        COALESCE((SELECT sum(lo.quantity) FROM loading_order lo
          JOIN document d ON d.id = lo.document_id AND d.status = 'ISSUED'
          JOIN sales_order so ON so.id = d.sales_order_id AND so.site_id = sb.site_id
          WHERE EXISTS (SELECT 1 FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id
                        WHERE si.sales_order_id = so.id AND pi.sku_id = sb.sku_id)
            AND NOT EXISTS (SELECT 1 FROM document b JOIN signature sg ON sg.document_id = b.id AND sg.status = 'SIGNED'
                            WHERE b.sales_order_id = so.id AND b.doc_type = 'BAST')), 0)::float8 AS dialokasikan,
        ${NM("sb.min_quantity")} AS "minQuantity", ${NM("sb.capacity")} AS capacity
      FROM stock_balance sb JOIN site st ON st.id = sb.site_id JOIN sku k ON k.id = sb.sku_id
      WHERE ${where(conds)} ORDER BY st.name, k.code`);
    return rows.map((r) => {
      const tersedia = r.saldo - r.dialokasikan;
      return { ...r, tersedia, belowMin: tersedia < r.minQuantity };
    });
  });

export const stockMovements = (stockBalanceId: string): Promise<Result<T.MovementRow[]>> =>
  run(async () => {
    const s = await needRole("FOREMAN", "MANAGEMENT");
    assertUuid(stockBalanceId, "Saldo stok");
    const own = await q<{ id: string }>(sql`SELECT sb.id FROM stock_balance sb WHERE sb.id = ${stockBalanceId}::uuid AND ${siteScope(s, "sb.site_id")}`);
    if (!own[0]) throw forbidden();
    return q<T.MovementRow>(sql`
      SELECT id, movement_type::text AS "movementType", ${NM("quantity")} AS quantity, ${NM("balance_after")} AS "balanceAfter",
        bast_document_id AS "bastDocumentId", notes, ${TS("created_at")} AS "createdAt"
      FROM stock_movement WHERE stock_balance_id = ${stockBalanceId}::uuid ORDER BY created_at DESC, id LIMIT 200`);
  });

const LO_SELECT = sql`
  SELECT d.id AS "documentId", d.doc_number AS "docNumber", ${DT("d.doc_date")} AS "docDate", d.status::text AS status,
    so.id AS "salesOrderId", so.so_number AS "soNumber", po.po_number AS "poNumber", so.site_id AS "siteId", st.name AS "siteName",
    x.name AS "skuName", ${NM("lo.quantity")} AS quantity, lo.unit, u.name AS "issuedByName", ${TS("lo.stock_checked_at")} AS "stockCheckedAt"
  FROM loading_order lo JOIN document d ON d.id = lo.document_id
  JOIN sales_order so ON so.id = d.sales_order_id JOIN purchase_order po ON po.id = so.po_id
  JOIN site st ON st.id = so.site_id JOIN app_user u ON u.id = lo.issued_by
  JOIN LATERAL (SELECT min(k.name) AS name FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id JOIN sku k ON k.id = pi.sku_id
                WHERE si.sales_order_id = so.id) x ON true`;

export const listLo = (f?: T.LoFilter): Promise<Result<Paged<T.LoRow>>> =>
  run(async () => {
    const s = await needRole("FOREMAN", "MANAGEMENT");
    const p = pageOf(f);
    const conds = [siteScope(s, "so.site_id")];
    if (f?.status) conds.push(sql`d.status = ${f.status}::doc_status_enum`);
    if (f?.siteId) { assertUuid(f.siteId, "Site"); conds.push(sql`so.site_id = ${f.siteId}::uuid`); }
    if (f?.salesOrderId) { assertUuid(f.salesOrderId, "SO"); conds.push(sql`so.id = ${f.salesOrderId}::uuid`); }
    const w = where(conds);
    const [rows, total] = await Promise.all([
      q<T.LoRow>(sql`${LO_SELECT} WHERE ${w} ORDER BY d.doc_date DESC, d.doc_number DESC LIMIT ${p.pageSize} OFFSET ${p.offset}`),
      q<{ n: number }>(sql`SELECT count(*)::int AS n FROM loading_order lo JOIN document d ON d.id = lo.document_id
        JOIN sales_order so ON so.id = d.sales_order_id WHERE ${w}`),
    ]);
    return paged(rows, total[0]?.n ?? 0, p);
  });

/** SO yang belum punya LO aktif, siap diterbitkan LO oleh Foreman (site-nya). */
export const listSoAwaitingLo = (): Promise<Result<{ id: string; soNumber: string; poNumber: string; skuName: string; quantity: number; unit: string; siteName: string }[]>> =>
  run(async () => {
    const s = await needRole("FOREMAN", "MANAGEMENT");
    return q(sql`
      SELECT so.id, so.so_number AS "soNumber", po.po_number AS "poNumber", x.name AS "skuName", x.qty AS quantity, x.unit, st.name AS "siteName"
      FROM sales_order so JOIN purchase_order po ON po.id = so.po_id JOIN site st ON st.id = so.site_id
      JOIN LATERAL (SELECT min(k.name) AS name, ${NM("sum(si.quantity)")} AS qty, min(si.unit) AS unit
        FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id JOIN sku k ON k.id = pi.sku_id WHERE si.sales_order_id = so.id) x ON true
      WHERE so.status = 'CREATED' AND ${siteScope(s, "so.site_id")}
        AND NOT EXISTS (SELECT 1 FROM document d WHERE d.sales_order_id = so.id AND d.doc_type = 'LO' AND d.status = 'ISSUED')
      ORDER BY so.so_number`);
  });

export const reconcile = (): Promise<Result<T.ReconcileRow[]>> =>
  run(async () => {
    const s = await needRole("FOREMAN", "MANAGEMENT");
    return q<T.ReconcileRow>(sql`
      SELECT sb.id AS "stockBalanceId", st.name AS "siteName", k.name AS "skuName", ${NM("sb.quantity")} AS saldo,
        COALESCE(sum(CASE WHEN m.movement_type = 'IN' THEN m.quantity ELSE -m.quantity END), 0)::float8 AS "netMovement",
        (sb.quantity - COALESCE(sum(CASE WHEN m.movement_type = 'IN' THEN m.quantity ELSE -m.quantity END), 0))::float8 AS selisih
      FROM stock_balance sb JOIN site st ON st.id = sb.site_id JOIN sku k ON k.id = sb.sku_id
      LEFT JOIN stock_movement m ON m.stock_balance_id = sb.id
      WHERE ${siteScope(s, "sb.site_id")} GROUP BY sb.id, st.name, k.name ORDER BY st.name, k.name`);
  });

// ---------- Tulis ----------
const issueSchema = z.object({ salesOrderId: zid, quantity: z.number().positive("Jumlah harus lebih dari 0").optional() });

/** Terbitkan LO. Baris saldo dikunci agar dua LO bersamaan tidak melebihi stok tersedia. */
export const issueLo = (i: T.IssueLoInput): Promise<Result<{ documentId: string; docNumber: string }>> =>
  run(async () => {
    const s = await needRole("FOREMAN");
    const v = issueSchema.parse(i);
    return prisma.$transaction(async (tx) => {
      const so = await loadSoCore(tx, v.salesOrderId, true);
      if (so.siteId !== s.siteId) throw forbidden("SO ini bukan milik site Anda.");
      if (so.status !== "CREATED") throw conflict("LO hanya bisa diterbitkan untuk SO berstatus CREATED.");
      const qty = v.quantity ?? so.quantity;
      if (qty > so.quantity) throw bad("Jumlah LO melebihi jumlah SO.");
      const active = await tx.document.count({ where: { sales_order_id: so.id, doc_type: "LO", status: "ISSUED" } });
      if (active > 0) throw conflict("SO ini sudah punya LO aktif.");

      const bal = await tx.$queryRaw<{ id: string; quantity: number }[]>(sql`
        SELECT id, quantity::float8 AS quantity FROM stock_balance WHERE site_id = ${so.siteId}::uuid AND sku_id = ${so.skuId}::uuid FOR UPDATE`);
      if (!bal[0]) throw conflict(`Belum ada stok ${so.skuName} di site ini.`);
      const alloc = (await tx.$queryRaw<{ x: number }[]>(sql`SELECT ${allocatedSql(so.siteId, so.skuId)} AS x`))[0].x;
      const tersedia = bal[0].quantity - alloc;
      if (qty > tersedia) throw conflict(`Stok ${so.skuName} tidak cukup: tersedia ${tersedia}, diminta ${qty}.`);

      const docNumber = await nextNumber(tx, "LO", "document.doc_number", sql`doc_type = 'LO'`);
      const doc = await tx.document.create({
        data: {
          doc_type: "LO", doc_number: docNumber, doc_date: new Date(), sales_order_id: so.id, status: "ISSUED", created_by: s.userId,
          loading_order: { create: { issued_by: s.userId, stock_checked_at: new Date(), quantity: qty, unit: so.unit } },
        },
      });
      await writeAudit(tx, { entityType: "LO", entityId: doc.id, fromStatus: null, toStatus: "ISSUED", actorId: s.userId });
      await setSoStatusTx(tx, s, so.id, "CREATED", "LOADED");
      return { documentId: doc.id, docNumber };
    });
  });

/** Batalkan LO macet. Foreman (site-nya) atau Management, selama BAST belum SIGNED dan pengiriman belum jalan. */
export const cancelLo = (i: T.CancelLoInput): Promise<Result<{ documentId: string }>> =>
  run(async () => {
    const s = await needRole("FOREMAN", "MANAGEMENT");
    const v = z.object({ documentId: zid, note: z.string().trim().min(1, "Alasan pembatalan wajib diisi") }).parse(i);
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ soId: string; siteId: string; status: string }[]>(sql`
        SELECT so.id AS "soId", so.site_id AS "siteId", d.status::text AS status FROM document d
        JOIN sales_order so ON so.id = d.sales_order_id WHERE d.id = ${v.documentId}::uuid AND d.doc_type = 'LO' FOR UPDATE OF d`);
      const lo = rows[0];
      if (!lo) throw notFound("LO tidak ditemukan.");
      if (s.role === "FOREMAN" && lo.siteId !== s.siteId) throw forbidden("LO ini bukan milik site Anda.");
      if (lo.status !== "ISSUED") throw conflict("Hanya LO berstatus ISSUED yang bisa dibatalkan.");

      const signed = await tx.signature.count({ where: { status: "SIGNED", document: { sales_order_id: lo.soId, doc_type: "BAST" } } });
      if (signed > 0) throw conflict("BAST sudah ditandatangani, LO tidak bisa dibatalkan.");
      const ship = await tx.shipment.findUnique({ where: { sales_order_id: lo.soId }, select: { status: true } });
      if (ship && (ship.status === "STARTED" || ship.status === "COMPLETED")) {
        throw conflict("Pengiriman sudah berjalan. Batalkan lewat pembatalan SO oleh Management.");
      }

      await tx.document.update({ where: { id: v.documentId }, data: { status: "CANCELLED" } });
      await writeAudit(tx, { entityType: "LO", entityId: v.documentId, fromStatus: "ISSUED", toStatus: "CANCELLED", actorId: s.userId, note: v.note });
      // [ASUMSI] SPP dan DO yang masih ISSUED untuk SO itu ikut dibatalkan karena bergantung pada LO.
      const deps = await tx.document.findMany({ where: { sales_order_id: lo.soId, doc_type: { in: ["SPP", "DO"] }, status: "ISSUED" }, select: { id: true, doc_type: true } });
      for (const d of deps) {
        await tx.document.update({ where: { id: d.id }, data: { status: "CANCELLED" } });
        await writeAudit(tx, { entityType: d.doc_type as "SPP" | "DO", entityId: d.id, fromStatus: "ISSUED", toStatus: "CANCELLED", actorId: s.userId, note: `Ikut batal: ${v.note}` });
      }
      const otherActive = await tx.document.count({ where: { sales_order_id: lo.soId, doc_type: "LO", status: "ISSUED" } });
      if (otherActive === 0) {
        const so = await tx.sales_order.findUnique({ where: { id: lo.soId }, select: { status: true } });
        if (so?.status === "LOADED") await setSoStatusTx(tx, s, lo.soId, "LOADED", "CREATED", v.note);
      }
      return { documentId: v.documentId };
    });
  });

export { recordStockOut };
