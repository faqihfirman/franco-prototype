import { randomUUID } from "node:crypto";
import { z } from "zod";
import { zid } from "@/lib/zod-ids";
import { writeAudit } from "@/features/identity";
import { recordStockOut } from "@/features/inventory";
import { loadSoCore, setSoStatusTx } from "@/features/ordering";
import { nextNumber } from "@/lib/numbering";
import { prisma } from "@/lib/prisma";
import { conflict, forbidden, notFound, run, type Paged, type Result } from "@/lib/result";
import { DT, NM, assertUuid, needRole, pageOf, paged, q, sql, soScope, where } from "@/lib/sql";
import type * as T from "./types";

const DOC_SELECT = sql`
  SELECT d.id, d.doc_type::text AS "docType", d.doc_number AS "docNumber", ${DT("d.doc_date")} AS "docDate", d.status::text AS status,
    so.id AS "salesOrderId", so.so_number AS "soNumber", po.po_number AS "poNumber", po.client_id AS "clientId", c.name AS "clientName",
    so.site_id AS "siteId", st.name AS "siteName",
    COALESCE(${NM("lo.quantity")}, ${NM("sp.quantity")}, ${NM("dv.quantity")}, ${NM("b.amount_shipped")}) AS quantity,
    COALESCE(lo.unit, sp.unit, dv.unit, b.unit) AS unit
  FROM document d JOIN sales_order so ON so.id = d.sales_order_id JOIN purchase_order po ON po.id = so.po_id
  JOIN client c ON c.id = po.client_id JOIN site st ON st.id = so.site_id
  LEFT JOIN loading_order lo ON lo.document_id = d.id LEFT JOIN spp sp ON sp.document_id = d.id
  LEFT JOIN delivery_order dv ON dv.document_id = d.id LEFT JOIN bast b ON b.document_id = d.id`;

type Base = Omit<T.DocumentRow, "files" | "signature">;

async function attach(rows: Base[]): Promise<T.DocumentRow[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [files, sigs] = await Promise.all([
    prisma.document_file.findMany({ where: { document_id: { in: ids } }, orderBy: { uploaded_at: "asc" }, include: { ocr_result: { select: { status: true }, take: 1 } } }),
    prisma.signature.findMany({ where: { document_id: { in: ids } }, orderBy: { signed_at: "desc" }, include: { app_user: { select: { name: true } } } }),
  ]);
  return rows.map((r) => {
    const sg = sigs.find((x) => x.document_id === r.id);
    return {
      ...r,
      files: files.filter((f) => f.document_id === r.id).map((f): T.DocFileRow => ({
        id: f.id, documentId: f.document_id, fileName: f.file_name, fileUrl: f.file_url, mimeType: f.mime_type,
        fileSizeBytes: f.file_size_bytes == null ? null : Number(f.file_size_bytes), source: f.source,
        uploadedAt: f.uploaded_at.toISOString(), ocrStatus: f.ocr_result[0]?.status ?? null,
      })),
      signature: sg ? {
        id: sg.id, status: sg.status, provider: sg.provider, providerRef: sg.provider_ref, signerName: sg.app_user.name,
        signedAt: sg.signed_at ? sg.signed_at.toISOString() : null,
      } : null,
    };
  });
}

/** Pembatas dokumen per sesi, lewat SO dan PO-nya. */
const docScope = (s: Parameters<typeof soScope>[0]) => soScope(s, "so", "po");

export const listDocuments = (f?: T.DocFilter): Promise<Result<Paged<T.DocumentRow>>> =>
  run(async () => {
    const s = await needRole("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER");
    const p = pageOf(f);
    const conds = [docScope(s)];
    if (f?.salesOrderId) { assertUuid(f.salesOrderId, "SO"); conds.push(sql`so.id = ${f.salesOrderId}::uuid`); }
    if (f?.docType) conds.push(sql`d.doc_type = ${f.docType}::doc_type_enum`);
    if (f?.status) conds.push(sql`d.status = ${f.status}::doc_status_enum`);
    if (f?.q) conds.push(sql`(d.doc_number ILIKE ${"%" + f.q + "%"} OR so.so_number ILIKE ${"%" + f.q + "%"} OR po.po_number ILIKE ${"%" + f.q + "%"})`);
    const w = where(conds);
    const [rows, total] = await Promise.all([
      q<Base>(sql`${DOC_SELECT} WHERE ${w} ORDER BY d.doc_date DESC, d.doc_number DESC LIMIT ${p.pageSize} OFFSET ${p.offset}`),
      q<{ n: number }>(sql`SELECT count(*)::int AS n FROM document d JOIN sales_order so ON so.id = d.sales_order_id
        JOIN purchase_order po ON po.id = so.po_id WHERE ${w}`),
    ]);
    return paged(await attach(rows), total[0]?.n ?? 0, p);
  });

export const getDocument = (documentId: string): Promise<Result<T.DocumentRow>> =>
  run(async () => {
    const s = await needRole("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER");
    assertUuid(documentId, "Dokumen");
    const rows = await q<Base>(sql`${DOC_SELECT} WHERE d.id = ${documentId}::uuid AND ${docScope(s)}`);
    if (!rows[0]) throw notFound("Dokumen tidak ditemukan.");
    return (await attach(rows))[0];
  });

async function bastBy(cond: ReturnType<typeof sql>, s: Parameters<typeof soScope>[0]): Promise<T.BastDetail | null> {
  const rows = await q<Base & Omit<T.BastDetail, keyof T.DocumentRow>>(sql`
    SELECT x.*, ${DT("b.bast_date")} AS "bastDate", b.receiver_name AS "receiverName", b.recipient_address AS "recipientAddress",
      ${NM("b.amount_shipped")} AS "amountShipped", ${NM("b.amount_received")} AS "amountReceived", ${NM("b.amount_loss")} AS "amountLoss",
      sh.id AS "shipmentId", dr.name AS "driverName", v.plate_number AS "plateNumber"
    FROM (${DOC_SELECT} WHERE d.doc_type = 'BAST' AND ${cond} AND ${docScope(s)}) x
    JOIN bast b ON b.document_id = x.id
    LEFT JOIN shipment sh ON sh.sales_order_id = x."salesOrderId" LEFT JOIN driver dr ON dr.id = sh.driver_id
    LEFT JOIN vehicle v ON v.id = sh.vehicle_id LIMIT 1`);
  if (!rows[0]) return null;
  const [doc] = await attach([rows[0]]);
  return { ...rows[0], files: doc.files, signature: doc.signature };
}

export const getBast = (bastId: string): Promise<Result<T.BastDetail>> =>
  run(async () => {
    const s = await needRole("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER");
    assertUuid(bastId, "BAST");
    const r = await bastBy(sql`d.id = ${bastId}::uuid`, s);
    if (!r) throw notFound("BAST tidak ditemukan.");
    return r;
  });

export const getBastBySalesOrder = (salesOrderId: string): Promise<Result<T.BastDetail | null>> =>
  run(async () => {
    const s = await needRole("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER");
    assertUuid(salesOrderId, "SO");
    return bastBy(sql`d.sales_order_id = ${salesOrderId}::uuid AND d.status <> 'CANCELLED'`, s);
  });

/** SO yang menunggu SPP atau DO, untuk layar penerbitan Foreman. */
export const listPendingIssue = (): Promise<Result<{ soId: string; soNumber: string; poNumber: string; loNumber: string; next: "SPP" | "DO"; quantity: number; unit: string }[]>> =>
  run(async () => {
    const s = await needRole("FOREMAN", "MANAGEMENT");
    const scope = s.role === "FOREMAN" ? sql`so.site_id = ${s.siteId}::uuid` : sql`TRUE`;
    return q(sql`
      SELECT so.id AS "soId", so.so_number AS "soNumber", po.po_number AS "poNumber", lod.doc_number AS "loNumber",
        CASE WHEN sppd.id IS NULL THEN 'SPP' ELSE 'DO' END AS next, ${NM("lo.quantity")} AS quantity, lo.unit
      FROM sales_order so JOIN purchase_order po ON po.id = so.po_id
      JOIN document lod ON lod.sales_order_id = so.id AND lod.doc_type = 'LO' AND lod.status = 'ISSUED'
      JOIN loading_order lo ON lo.document_id = lod.id
      LEFT JOIN document sppd ON sppd.sales_order_id = so.id AND sppd.doc_type = 'SPP' AND sppd.status = 'ISSUED'
      WHERE ${scope} AND so.status = 'LOADED'
        AND NOT EXISTS (SELECT 1 FROM document dd WHERE dd.sales_order_id = so.id AND dd.doc_type = 'DO' AND dd.status = 'ISSUED')
      ORDER BY so.so_number`);
  });

// ---------- Tulis ----------
const soIdSchema = z.object({ salesOrderId: zid });

async function issueNext(type: "SPP" | "DO", salesOrderId: string): Promise<{ documentId: string; docNumber: string }> {
  const s = await needRole("FOREMAN");
  return prisma.$transaction(async (tx) => {
    const so = await loadSoCore(tx, salesOrderId, true);
    if (so.siteId !== s.siteId) throw forbidden("SO ini bukan milik site Anda.");
    if (so.status !== "LOADED") throw conflict(`${type} hanya bisa diterbitkan untuk SO yang sudah punya LO.`);
    const lo = await tx.loading_order.findFirst({ where: { document: { sales_order_id: so.id, doc_type: "LO", status: "ISSUED" } } });
    if (!lo) throw conflict("Belum ada LO aktif untuk SO ini.");
    if (type === "DO") {
      const spp = await tx.document.count({ where: { sales_order_id: so.id, doc_type: "SPP", status: "ISSUED" } });
      if (spp === 0) throw conflict("DO hanya bisa diterbitkan setelah SPP.");
    }
    if ((await tx.document.count({ where: { sales_order_id: so.id, doc_type: type, status: "ISSUED" } })) > 0) {
      throw conflict(`${type} untuk SO ini sudah terbit.`);
    }
    const docNumber = await nextNumber(tx, type, "document.doc_number", sql`doc_type = ${type}::doc_type_enum`);
    const base = { doc_type: type, doc_number: docNumber, doc_date: new Date(), sales_order_id: so.id, status: "ISSUED" as const, created_by: s.userId };
    const body = { quantity: lo.quantity, unit: lo.unit };
    const doc = await tx.document.create({
      data: type === "SPP"
        ? { ...base, spp: { create: body } }
        : { ...base, delivery_order: { create: { ...body, issued_by: s.userId } } },
    });
    // Berkas cetak dibuat sistem. Unggahan berkas asli (Supabase Storage) dikerjakan di M5.
    await tx.document_file.create({
      data: { document_id: doc.id, file_name: `${docNumber}.html`, file_url: `/dokumen/${doc.id}/cetak`, mime_type: "text/html", source: "SYSTEM_GENERATED", uploaded_by: s.userId },
    });
    await writeAudit(tx, { entityType: type, entityId: doc.id, fromStatus: null, toStatus: "ISSUED", actorId: s.userId });
    return { documentId: doc.id, docNumber };
  });
}

export const issueSpp = (i: T.IssueDocInput): Promise<Result<{ documentId: string; docNumber: string }>> =>
  run(() => issueNext("SPP", soIdSchema.parse(i).salesOrderId));
export const issueDo = (i: T.IssueDocInput): Promise<Result<{ documentId: string; docNumber: string }>> =>
  run(() => issueNext("DO", soIdSchema.parse(i).salesOrderId));

/** Penyedia tanda tangan tiruan. Selalu berhasil dan mengembalikan referensi unik. */
function mockSign(): { provider: string; providerRef: string } {
  return { provider: "mock", providerRef: `MOCK-${randomUUID().slice(0, 8).toUpperCase()}` };
}

/**
 * Tanda tangan BAST oleh Client pemilik PO. Satu transaksi: kunci tanda tangan lalu baris saldo,
 * mutasi stok OUT dengan balance_after, saldo berkurang, SO COMPLETED (`.agent/05-workflow.md` bagian 4).
 */
export const signBast = (i: T.SignBastInput): Promise<Result<{ bastId: string; providerRef: string }>> =>
  run(async () => {
    const s = await needRole("CLIENT");
    const { bastId } = z.object({ bastId: zid }).parse(i);
    return prisma.$transaction(async (tx) => {
      const info = await tx.$queryRaw<{ soId: string; clientId: string; siteId: string; status: string; shipped: number; skuId: string | null }[]>(sql`
        SELECT so.id AS "soId", po.client_id AS "clientId", so.site_id AS "siteId", d.status::text AS status,
          b.amount_shipped::float8 AS shipped,
          (SELECT (array_agg(pi.sku_id))[1] FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id WHERE si.sales_order_id = so.id) AS "skuId"
        FROM document d JOIN bast b ON b.document_id = d.id JOIN sales_order so ON so.id = d.sales_order_id
        JOIN purchase_order po ON po.id = so.po_id WHERE d.id = ${bastId}::uuid AND d.doc_type = 'BAST'`);
      const b = info[0];
      if (!b) throw notFound("BAST tidak ditemukan.");
      if (b.clientId !== s.clientId) throw forbidden("BAST ini bukan milik client Anda.");
      if (b.status !== "ISSUED") throw conflict("BAST belum berstatus ISSUED.");
      if (!b.skuId) throw conflict("SO tidak punya item.");

      // 1) Kunci tanda tangan: dua klik atau dua permintaan untuk BAST yang sama menjadi berurutan.
      const sigs = await tx.$queryRaw<{ id: string; status: string }[]>(sql`
        SELECT id, status::text AS status FROM signature WHERE document_id = ${bastId}::uuid ORDER BY signed_at DESC NULLS FIRST FOR UPDATE`);
      if (sigs.some((x) => x.status === "SIGNED")) throw conflict("BAST ini sudah ditandatangani.");

      // 2) Potong stok lewat inventory (mengunci saldo, urutan kunci: tanda tangan lalu saldo).
      await recordStockOut(tx, { siteId: b.siteId, skuId: b.skuId, quantity: b.shipped, bastDocumentId: bastId, actorId: s.userId });

      const { provider, providerRef } = mockSign();
      const now = new Date();
      const pending = sigs.find((x) => x.status !== "SIGNED");
      if (pending) {
        await tx.signature.update({ where: { id: pending.id }, data: { signer_id: s.userId, provider, provider_ref: providerRef, status: "SIGNED", signed_at: now } });
      } else {
        await tx.signature.create({ data: { document_id: bastId, signer_id: s.userId, provider, provider_ref: providerRef, status: "SIGNED", signed_at: now } });
      }

      await writeAudit(tx, { entityType: "SIGNATURE", entityId: bastId, fromStatus: pending?.status ?? null, toStatus: "SIGNED", actorId: s.userId, note: providerRef });
      await setSoStatusTx(tx, s, b.soId, "LOADED", "COMPLETED");
      return { bastId, providerRef };
    });
  });

const fileSchema = z.object({
  documentId: zid, fileUrl: z.string().trim().min(1), fileName: z.string().trim().min(1),
  mimeType: z.string().nullish(), fileSizeBytes: z.number().int().nonnegative().nullish(),
});

/** Catat berkas untuk dokumen. Driver untuk BAST, Foreman untuk dokumen di site-nya. */
export const registerFile = (i: T.RegisterFileInput): Promise<Result<T.DocFileRow>> =>
  run(async () => {
    const s = await needRole("FOREMAN", "DRIVER", "MANAGEMENT");
    const v = fileSchema.parse(i);
    const rows = await q<{ siteId: string; docType: string; soId: string }>(sql`
      SELECT so.site_id AS "siteId", d.doc_type::text AS "docType", so.id AS "soId" FROM document d JOIN sales_order so ON so.id = d.sales_order_id
      WHERE d.id = ${v.documentId}::uuid`);
    const d = rows[0];
    if (!d) throw notFound("Dokumen tidak ditemukan.");
    if (s.role === "FOREMAN" && d.siteId !== s.siteId) throw forbidden();
    if (s.role === "DRIVER") {
      if (d.docType !== "BAST") throw forbidden("Driver hanya boleh mengunggah foto BAST.");
      const own = await q<{ n: number }>(sql`SELECT count(*)::int AS n FROM shipment WHERE sales_order_id = ${d.soId}::uuid AND driver_id = ${s.driverId}::uuid`);
      if (!own[0]?.n) throw forbidden("Pengiriman ini bukan tugas Anda.");
    }
    const f = await prisma.document_file.create({
      data: {
        document_id: v.documentId, file_name: v.fileName, file_url: v.fileUrl, mime_type: v.mimeType ?? null,
        file_size_bytes: v.fileSizeBytes ?? null, source: s.role === "DRIVER" ? "DRIVER_UPLOAD" : "FOREMAN_UPLOAD", uploaded_by: s.userId,
      },
    });
    return {
      id: f.id, documentId: f.document_id, fileName: f.file_name, fileUrl: f.file_url, mimeType: f.mime_type,
      fileSizeBytes: f.file_size_bytes == null ? null : Number(f.file_size_bytes), source: f.source, uploadedAt: f.uploaded_at.toISOString(), ocrStatus: null,
    };
  });

export const getFileUrl = (fileId: string): Promise<Result<T.FileUrl>> =>
  run(async () => {
    const s = await needRole("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER", "DRIVER");
    assertUuid(fileId, "Berkas");
    const rows = await q<{ url: string; fileName: string; mimeType: string | null }>(sql`
      SELECT f.file_url AS url, f.file_name AS "fileName", f.mime_type AS "mimeType" FROM document_file f
      JOIN document d ON d.id = f.document_id JOIN sales_order so ON so.id = d.sales_order_id JOIN purchase_order po ON po.id = so.po_id
      WHERE f.id = ${fileId}::uuid AND ${docScope(s)}`);
    if (!rows[0]) throw notFound("Berkas tidak ditemukan.");
    return rows[0];
  });

