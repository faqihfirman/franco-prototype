import { Prisma } from "@prisma/client";
import { z } from "zod";
import { zid } from "@/lib/zod-ids";
import { writeAudit } from "@/features/identity";
import { nextNumber } from "@/lib/numbering";
import { prisma } from "@/lib/prisma";
import { bad, conflict, notFound, run, type Paged, type Result } from "@/lib/result";
import { DT, NM, TS, assertUuid, needRole, pageOf, paged, q, sql, where } from "@/lib/sql";
import type * as T from "./types";

const INV_SELECT = sql`
  SELECT i.id, i.invoice_number AS "invoiceNumber", i.invoice_type::text AS "invoiceType", i.status::text AS status,
    COALESCE(i.client_id, i.transporter_id) AS "partyId", COALESCE(c.name, tr.name) AS "partyName",
    ${DT("i.period_start")} AS "periodStart", ${DT("i.period_end")} AS "periodEnd", ${TS("i.issued_at")} AS "issuedAt",
    ${NM("i.total_amount")} AS "totalAmount", (SELECT count(*) FROM invoice_item WHERE invoice_id = i.id)::int AS "itemCount"
  FROM invoice i LEFT JOIN client c ON c.id = i.client_id LEFT JOIN transporter tr ON tr.id = i.transporter_id`;

/** Pembatas invoice per sesi: Management semua, Client hanya invoice CLIENT miliknya, Transportir hanya miliknya. */
function scope(s: { role: string; clientId: string | null; transporterId: string | null }) {
  if (s.role === "MANAGEMENT") return sql`TRUE`;
  if (s.role === "CLIENT") return sql`i.invoice_type = 'CLIENT' AND i.client_id = ${s.clientId}::uuid`;
  if (s.role === "TRANSPORTER") return sql`i.invoice_type = 'TRANSPORTER' AND i.transporter_id = ${s.transporterId}::uuid`;
  return sql`FALSE`;
}

export const listInvoices = (f?: T.InvoiceFilter): Promise<Result<Paged<T.InvoiceRow>>> =>
  run(async () => {
    const s = await needRole("CLIENT", "MANAGEMENT", "TRANSPORTER");
    const p = pageOf(f);
    const conds = [scope(s)];
    if (f?.status) conds.push(sql`i.status = ${f.status}::invoice_status_enum`);
    if (f?.invoiceType) conds.push(sql`i.invoice_type = ${f.invoiceType}::invoice_type_enum`);
    const w = where(conds);
    const [rows, total] = await Promise.all([
      q<T.InvoiceRow>(sql`${INV_SELECT} WHERE ${w} ORDER BY i.period_end DESC, i.invoice_number DESC LIMIT ${p.pageSize} OFFSET ${p.offset}`),
      q<{ n: number }>(sql`SELECT count(*)::int AS n FROM invoice i WHERE ${w}`),
    ]);
    return paged(rows, total[0]?.n ?? 0, p);
  });

export const getInvoice = (id: string): Promise<Result<T.InvoiceDetail>> =>
  run(async () => {
    const s = await needRole("CLIENT", "MANAGEMENT", "TRANSPORTER");
    assertUuid(id, "Invoice");
    const rows = await q<T.InvoiceRow>(sql`${INV_SELECT} WHERE i.id = ${id}::uuid AND ${scope(s)}`);
    if (!rows[0]) throw notFound("Invoice tidak ditemukan.");
    const items = await q<T.InvoiceItemRow>(sql`
      SELECT ii.id, ii.sales_order_id AS "salesOrderId", so.so_number AS "soNumber", po.po_number AS "poNumber", ii.description,
        ${NM("ii.quantity")} AS quantity, ${NM("ii.unit_price")} AS "unitPrice", ${NM("ii.amount")} AS amount
      FROM invoice_item ii JOIN sales_order so ON so.id = ii.sales_order_id JOIN purchase_order po ON po.id = so.po_id
      WHERE ii.invoice_id = ${id}::uuid ORDER BY so.so_number`);
    return { ...rows[0], items };
  });

const genSchema = z.object({
  type: z.enum(["CLIENT", "TRANSPORTER"]), clientId: zid.optional(), transporterId: zid.optional(),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal mulai harus YYYY-MM-DD"), periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal akhir harus YYYY-MM-DD"),
});

type Billable = { salesOrderId: string; soNumber: string; poNumber: string; description: string; quantity: number; unitPrice: number };

/** Pengiriman selesai pada periode yang belum ditagih pada tipe invoice yang sama. */
async function findBillable(db: Pick<typeof prisma, "$queryRaw">, v: z.infer<typeof genSchema>): Promise<Billable[]> {
  const party = v.type === "CLIENT" ? sql`po.client_id = ${v.clientId}::uuid` : sql`so.transporter_id = ${v.transporterId}::uuid`;
  const price = v.type === "CLIENT" ? sql`x.unit_price` : sql`x.oat_price`;
  return db.$queryRaw<Billable[]>(sql`
    SELECT so.id AS "salesOrderId", so.so_number AS "soNumber", po.po_number AS "poNumber", (so.so_number || ', ' || x.name) AS description,
      x.qty::float8 AS quantity, ${price}::float8 AS "unitPrice"
    FROM sales_order so JOIN purchase_order po ON po.id = so.po_id JOIN shipment sh ON sh.sales_order_id = so.id
    JOIN LATERAL (SELECT min(k.name) AS name, sum(si.quantity) AS qty, (array_agg(si.unit_price))[1] AS unit_price, (array_agg(si.oat_price))[1] AS oat_price
      FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id JOIN sku k ON k.id = pi.sku_id WHERE si.sales_order_id = so.id) x ON true
    WHERE so.status = 'COMPLETED' AND sh.status = 'COMPLETED' AND ${party}
      AND (sh.ended_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN ${v.periodStart}::date AND ${v.periodEnd}::date
      AND NOT EXISTS (SELECT 1 FROM invoice_item ii JOIN invoice iv ON iv.id = ii.invoice_id
                      WHERE ii.sales_order_id = so.id AND iv.invoice_type = ${v.type}::invoice_type_enum)
    ORDER BY so.so_number`);
}

function validate(i: T.GenerateInvoiceInput) {
  const v = genSchema.parse(i);
  if (v.periodEnd < v.periodStart) throw bad("Tanggal akhir tidak boleh sebelum tanggal mulai.");
  if (v.type === "CLIENT" && !v.clientId) throw bad("Pilih client untuk invoice client.");
  if (v.type === "TRANSPORTER" && !v.transporterId) throw bad("Pilih transportir untuk invoice transportir.");
  return v;
}

/** Pratinjau SO yang akan masuk invoice, sebelum dibuat. */
export const previewInvoice = (i: T.GenerateInvoiceInput): Promise<Result<{ items: T.BillableRow[]; total: number }>> =>
  run(async () => {
    await needRole("MANAGEMENT");
    const rows = await findBillable(prisma, validate(i));
    const items = rows.map((r) => ({ ...r, amount: r.quantity * r.unitPrice }));
    return { items, total: items.reduce((a, r) => a + r.amount, 0) };
  });

/** Buat invoice DRAFT dari pengiriman selesai pada periode. Satu SO tidak ditagih dua kali pada tipe yang sama. */
export const generateInvoice = (i: T.GenerateInvoiceInput): Promise<Result<{ id: string; invoiceNumber: string }>> =>
  run(async () => {
    const s = await needRole("MANAGEMENT");
    const v = validate(i);
    return prisma.$transaction(async (tx) => {
      // Kunci per tipe supaya dua pembuatan bersamaan tidak menagih SO yang sama.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"invoice:" + v.type}))`;
      const items = await findBillable(tx, v);
      if (items.length === 0) throw conflict("Tidak ada pengiriman selesai yang belum ditagih pada periode ini.");
      const invoiceNumber = await nextNumber(tx, "INV", "invoice.invoice_number");
      const inv = await tx.invoice.create({
        data: {
          invoice_number: invoiceNumber, invoice_type: v.type, client_id: v.type === "CLIENT" ? v.clientId : null,
          transporter_id: v.type === "TRANSPORTER" ? v.transporterId : null, period_start: new Date(v.periodStart), period_end: new Date(v.periodEnd), status: "DRAFT",
          invoice_item: { create: items.map((r) => ({ sales_order_id: r.salesOrderId, description: r.description, quantity: r.quantity, unit_price: r.unitPrice })) },
        },
      });
      // total_amount = jumlah invoice_item.amount (kolom generated, hanya dibaca).
      await tx.$executeRaw(Prisma.sql`UPDATE invoice SET total_amount = (SELECT COALESCE(sum(amount), 0) FROM invoice_item WHERE invoice_id = ${inv.id}::uuid) WHERE id = ${inv.id}::uuid`);
      await writeAudit(tx, { entityType: "INVOICE", entityId: inv.id, fromStatus: null, toStatus: "DRAFT", actorId: s.userId });
      return { id: inv.id, invoiceNumber };
    });
  });

async function move(id: string, from: "DRAFT" | "ISSUED", to: "ISSUED" | "PAID") {
  const s = await needRole("MANAGEMENT");
  assertUuid(id, "Invoice");
  return prisma.$transaction(async (tx) => {
    const r = await tx.invoice.updateMany({ where: { id, status: from }, data: { status: to, ...(to === "ISSUED" ? { issued_at: new Date() } : {}) } });
    if (r.count === 0) {
      if (!(await tx.invoice.findUnique({ where: { id }, select: { id: true } }))) throw notFound("Invoice tidak ditemukan.");
      throw conflict(`Invoice harus berstatus ${from} untuk aksi ini.`);
    }
    await writeAudit(tx, { entityType: "INVOICE", entityId: id, fromStatus: from, toStatus: to, actorId: s.userId });
    return { id };
  });
}
export const issueInvoice = (id: string): Promise<Result<{ id: string }>> => run(() => move(id, "DRAFT", "ISSUED"));
export const markPaid = (id: string): Promise<Result<{ id: string }>> => run(() => move(id, "ISSUED", "PAID"));

