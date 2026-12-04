import { z } from "zod";
import { zid } from "@/lib/zod-ids";
import { writeAudit } from "@/features/identity";
import { prisma } from "@/lib/prisma";
import { AppException, conflict, forbidden, notFound, run, type ErrorCode, type Paged, type Result } from "@/lib/result";
import { TS, assertUuid, needRole, pageOf, paged, q, sql, where } from "@/lib/sql";
import { extract, ocrEnabled } from "./provider";
import type * as T from "./types";

const MAX_ATTEMPTS = 3;

const SELECT = sql`
  SELECT o.id, o.document_file_id AS "documentFileId", d.id AS "documentId", d.doc_number AS "docNumber", f.file_name AS "fileName",
    f.file_url AS "fileUrl", o.status::text AS status, o.attempt_count AS "attemptCount", o.last_error AS "lastError",
    o.confidence::float8 AS confidence, o.extracted_data AS "extractedData", o.raw_text AS "rawText",
    u.name AS "reviewedByName", ${TS("o.reviewed_at")} AS "reviewedAt", ${TS("o.processed_at")} AS "processedAt"
  FROM ocr_result o JOIN document_file f ON f.id = o.document_file_id JOIN document d ON d.id = f.document_id
  JOIN sales_order so ON so.id = d.sales_order_id LEFT JOIN app_user u ON u.id = o.reviewed_by`;

const siteScope = (s: { role: string; siteId: string | null }) => (s.role === "FOREMAN" ? sql`so.site_id = ${s.siteId}::uuid` : sql`TRUE`);

export const listOcr = (f?: T.OcrFilter): Promise<Result<Paged<T.OcrResultRow>>> =>
  run(async () => {
    const s = await needRole("FOREMAN", "MANAGEMENT");
    const p = pageOf(f);
    const conds = [siteScope(s)];
    if (f?.status) conds.push(sql`o.status = ${f.status}::ocr_status_enum`);
    const w = where(conds);
    const [rows, total] = await Promise.all([
      q<T.OcrResultRow>(sql`${SELECT} WHERE ${w} ORDER BY (o.status = 'FAILED') DESC, o.processed_at DESC NULLS FIRST, d.doc_number DESC LIMIT ${p.pageSize} OFFSET ${p.offset}`),
      q<{ n: number }>(sql`SELECT count(*)::int AS n FROM ocr_result o JOIN document_file f ON f.id = o.document_file_id
        JOIN document d ON d.id = f.document_id JOIN sales_order so ON so.id = d.sales_order_id WHERE ${w}`),
    ]);
    return paged(rows, total[0]?.n ?? 0, p);
  });

export const getOcrResult = (documentFileId: string): Promise<Result<T.OcrResultRow | null>> =>
  run(async () => {
    const s = await needRole("FOREMAN", "MANAGEMENT");
    assertUuid(documentFileId, "Berkas");
    const rows = await q<T.OcrResultRow>(sql`${SELECT} WHERE o.document_file_id = ${documentFileId}::uuid AND ${siteScope(s)} ORDER BY o.processed_at DESC NULLS FIRST LIMIT 1`);
    return rows[0] ?? null;
  });

/** Masukkan berkas ke antrean OCR (status PENDING). Dipanggil setelah unggah, tanpa menunggu hasil. */
export const enqueueOcr = (documentFileId: string): Promise<Result<{ ocrId: string }>> =>
  run(async () => {
    await needRole("FOREMAN", "DRIVER", "MANAGEMENT");
    const v = zid.parse(documentFileId);
    const existing = await prisma.ocr_result.findFirst({ where: { document_file_id: v, status: { in: ["PENDING", "PROCESSING"] } } });
    if (existing) return { ocrId: existing.id };
    const r = await prisma.ocr_result.create({ data: { document_file_id: v, status: "PENDING" } });
    return { ocrId: r.id };
  });

/**
 * Proses satu antrean OCR dengan percobaan ulang sampai 3 kali (`attempt_count`, `last_error`).
 * Gagal ke-3 menjadi FAILED dan terlihat, Foreman lalu mengganti dengan input manual.
 * Bila penyedia AI belum diaktifkan, antrean dibiarkan PENDING dan tidak ada percobaan yang dihitung.
 * Fungsi ini dipanggil dari route handler setelah unggah, bukan dari klien.
 */
export async function runOcrJob(documentFileId: string): Promise<T.OcrStatus | "HELD"> {
  const row = await prisma.ocr_result.findFirst({ where: { document_file_id: documentFileId, status: { in: ["PENDING", "PROCESSING"] } }, orderBy: { attempt_count: "desc" } });
  if (!row) return "HELD";
  if (!ocrEnabled()) {
    await prisma.ocr_result.update({ where: { id: row.id }, data: { last_error: "Pemrosesan OCR otomatis belum diaktifkan. Gunakan input manual." } });
    return "HELD";
  }
  const file = await prisma.document_file.findUniqueOrThrow({ where: { id: documentFileId } });
  let attempts = row.attempt_count;
  while (attempts < MAX_ATTEMPTS) {
    attempts += 1;
    await prisma.ocr_result.update({ where: { id: row.id }, data: { status: "PROCESSING", attempt_count: attempts } });
    try {
      const r = await extract({ fileUrl: file.file_url, mimeType: file.mime_type });
      await prisma.ocr_result.update({
        where: { id: row.id },
        data: { status: "SUCCESS", raw_text: r.rawText, extracted_data: r.data as object, confidence: r.confidence, processed_at: new Date(), last_error: null },
      });
      return "SUCCESS";
    } catch (e) {
      const msg = e instanceof Error ? e.message : "OCR gagal";
      const failed = attempts >= MAX_ATTEMPTS;
      await prisma.ocr_result.update({ where: { id: row.id }, data: { status: failed ? "FAILED" : "PENDING", last_error: msg, processed_at: failed ? new Date() : null } });
      if (failed) return "FAILED";
    }
  }
  return "FAILED";
}

export const runOcr = (documentFileId: string): Promise<Result<T.OcrResultRow>> =>
  run(async () => {
    await needRole("FOREMAN", "MANAGEMENT");
    assertUuid(documentFileId, "Berkas");
    await runOcrJob(documentFileId);
    const rows = await q<T.OcrResultRow>(sql`${SELECT} WHERE o.document_file_id = ${documentFileId}::uuid ORDER BY o.processed_at DESC NULLS FIRST LIMIT 1`);
    if (!rows[0]) throw notFound("Hasil OCR tidak ditemukan.");
    return rows[0];
  });

const overrideSchema = z.object({
  fileId: zid,
  extractedData: z.object({
    docNumber: z.string().trim().optional(), receiverName: z.string().trim().optional(),
    amountReceived: z.number().min(0, "Jumlah diterima tidak boleh negatif").optional(), date: z.string().optional(),
  }).passthrough(),
});

/** Input manual Foreman. Mengganti hasil OCR (apa pun statusnya) dan menetapkan status REVIEWED. */
export const overrideOcr = (i: T.OverrideOcrInput): Promise<Result<T.OcrResultRow>> =>
  run(async () => {
    const s = await needRole("FOREMAN");
    const v = overrideSchema.parse(i);
    return prisma.$transaction(async (tx) => {
      const info = await tx.$queryRaw<{ docId: string; siteId: string; shipped: number | null }[]>(sql`
        SELECT d.id AS "docId", so.site_id AS "siteId", b.amount_shipped::float8 AS shipped FROM document_file f
        JOIN document d ON d.id = f.document_id JOIN sales_order so ON so.id = d.sales_order_id LEFT JOIN bast b ON b.document_id = d.id
        WHERE f.id = ${v.fileId}::uuid`);
      const f = info[0];
      if (!f) throw notFound("Berkas tidak ditemukan.");
      if (f.siteId !== s.siteId) throw forbidden("Berkas ini bukan milik site Anda.");
      const amt = v.extractedData.amountReceived;
      if (amt != null && f.shipped != null && amt > f.shipped) throw conflict("Jumlah diterima tidak boleh melebihi jumlah dikirim.");
      const existing = await tx.ocr_result.findFirst({ where: { document_file_id: v.fileId }, orderBy: { attempt_count: "desc" } });
      const data = { status: "REVIEWED" as const, extracted_data: v.extractedData as object, reviewed_by: s.userId, reviewed_at: new Date() };
      const saved = existing
        ? await tx.ocr_result.update({ where: { id: existing.id }, data })
        : await tx.ocr_result.create({ data: { document_file_id: v.fileId, ...data } });
      // Hasil tinjauan ikut mengisi BAST (jumlah diterima, penerima) bila ada.
      if (f.shipped != null && (amt != null || v.extractedData.receiverName)) {
        await tx.bast.update({ where: { document_id: f.docId }, data: { ...(amt != null ? { amount_received: amt } : {}), ...(v.extractedData.receiverName ? { receiver_name: v.extractedData.receiverName } : {}), verified_by: s.userId, verified_at: new Date() } });
      }
      await writeAudit(tx, { entityType: "OCR", entityId: saved.id, fromStatus: existing?.status ?? null, toStatus: "REVIEWED", actorId: s.userId, note: "Input manual Foreman" });
      return saved.id;
    }).then(async (id) => {
      const rows = await q<T.OcrResultRow>(sql`${SELECT} WHERE o.id = ${id}::uuid`);
      return rows[0];
    });
  });

/**
 * Unggah foto BAST (Driver atau Foreman): mencatat berkas lalu memasukkan antrean OCR.
 * Driver hanya untuk BAST pengiriman miliknya, Foreman hanya site-nya (dijaga di documents.registerFile).
 */
export const uploadBastFile = (i: T.UploadBastFileInput): Promise<Result<{ fileId: string; ocrId: string }>> =>
  run(async () => {
    await needRole("FOREMAN", "DRIVER");
    const { registerFile } = await import("@/features/documents");
    const reg = await registerFile({ documentId: i.bastId, fileUrl: i.fileUrl, fileName: i.fileName, mimeType: i.mimeType, fileSizeBytes: i.fileSizeBytes });
    if (!reg.ok) throw new AppException(reg.error.code as ErrorCode, reg.error.message);
    const r = await prisma.ocr_result.create({ data: { document_file_id: reg.data.id, status: "PENDING" } });
    return { fileId: reg.data.id, ocrId: r.id };
  });

