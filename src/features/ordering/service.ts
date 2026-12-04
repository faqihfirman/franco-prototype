import { z } from "zod";
import { zid } from "@/lib/zod-ids";
import { prisma, type Tx } from "@/lib/prisma";
import { bad, conflict, forbidden, notFound, run, unwrap, type Paged, type Result } from "@/lib/result";
import { DT, NM, TS, assertUuid, needRole, pageOf, paged, poScope, q, raw, sql, soScope, where } from "@/lib/sql";
import { nextNumber } from "@/lib/numbering";
import type { SessionUser } from "@/features/identity";
import { writeAudit } from "@/features/identity";
import * as master from "@/features/master-data";
import type * as T from "./types";

const PO_COLS = sql`
  po.id, po.po_number AS "poNumber", ${DT("po.po_date")} AS "poDate", po.status::text AS status,
  po.order_channel::text AS "orderChannel", po.client_id AS "clientId", c.name AS "clientName",
  b.name AS "branchName", po.site_id AS "siteId", s.name AS "siteName",
  (SELECT count(*) FROM po_item WHERE po_id = po.id)::int AS "itemCount",
  COALESCE((SELECT ${NM("sum(quantity)")} FROM po_item WHERE po_id = po.id), 0) AS "totalQuantity",
  (SELECT count(*) FROM sales_order WHERE po_id = po.id)::int AS "soCount"`;
const PO_FROM = sql`FROM purchase_order po JOIN client c ON c.id = po.client_id
  JOIN client_branch b ON b.id = po.client_branch_id JOIN site s ON s.id = po.site_id`;

async function session(...roles: Parameters<typeof needRole>) {
  return needRole(...roles);
}

function canSeePo(s: SessionUser, r: { clientId: string; siteId: string }) {
  if (s.role === "MANAGEMENT") return true;
  if (s.role === "CLIENT") return r.clientId === s.clientId;
  if (s.role === "FOREMAN") return r.siteId === s.siteId;
  return false;
}

// ---------- PO ----------
export const listPo = (f?: T.PoFilter): Promise<Result<Paged<T.PoListRow>>> =>
  run(async () => {
    const s = await session("CLIENT", "FOREMAN", "MANAGEMENT");
    return listPoFor(s, f);
  });

/** Dipakai juga oleh reporting. Cakupan data dari sesi. */
export async function listPoFor(s: SessionUser, f?: T.PoFilter): Promise<Paged<T.PoListRow>> {
  const p = pageOf(f);
  const conds = [poScope(s)];
  if (f?.status) conds.push(sql`po.status = ${f.status}::po_status_enum`);
  if (f?.from) conds.push(sql`po.po_date >= ${f.from}::date`);
  if (f?.to) conds.push(sql`po.po_date <= ${f.to}::date`);
  if (f?.clientId) { assertUuid(f.clientId, "Client"); conds.push(sql`po.client_id = ${f.clientId}::uuid`); }
  if (f?.siteId) { assertUuid(f.siteId, "Site"); conds.push(sql`po.site_id = ${f.siteId}::uuid`); }
  if (f?.q?.trim()) {
    const like = `%${f.q.trim()}%`;
    conds.push(sql`(po.po_number ILIKE ${like} OR c.name ILIKE ${like} OR b.name ILIKE ${like})`);
  }
  const w = where(conds);
  const [rows, total] = await Promise.all([
    q<T.PoListRow>(sql`SELECT ${PO_COLS} ${PO_FROM} WHERE ${w} ORDER BY po.po_date DESC, po.po_number DESC LIMIT ${p.pageSize} OFFSET ${p.offset}`),
    q<{ n: number }>(sql`SELECT count(*)::int AS n ${PO_FROM} WHERE ${w}`),
  ]);
  return paged(rows, total[0].n, p);
}

export const getPo = (id: string): Promise<Result<T.PoDetail>> =>
  run(async () => {
    const s = await session("CLIENT", "FOREMAN", "MANAGEMENT");
    assertUuid(id, "PO");
    const r = await q<T.PoListRow & Omit<T.PoDetail, keyof T.PoListRow | "items" | "salesOrders">>(sql`
      SELECT ${PO_COLS}, po.transaction_type AS "transactionType", po.client_branch_id AS "branchId",
        po.recipient_name AS "recipientName", po.recipient_phone AS "recipientPhone", po.recipient_address AS "recipientAddress",
        po.notes, ${TS("po.verified_at")} AS "verifiedAt", vu.name AS "verifiedByName", cu.name AS "createdByName"
      ${PO_FROM} LEFT JOIN app_user vu ON vu.id = po.verified_by JOIN app_user cu ON cu.id = po.created_by
      WHERE po.id = ${id}::uuid`);
    if (!r[0]) throw notFound("PO tidak ditemukan.");
    if (!canSeePo(s, r[0])) throw forbidden("Anda tidak berhak melihat PO ini.");
    const items = await q<T.PoItemRow>(sql`
      SELECT pi.id, pi.sku_id AS "skuId", k.code AS "skuCode", k.name AS "skuName", ${NM("pi.quantity")} AS quantity,
        pi.unit, ${NM("pi.unit_price")} AS "unitPrice",
        (SELECT si.sales_order_id FROM so_item si JOIN sales_order so ON so.id = si.sales_order_id
           WHERE si.po_item_id = pi.id AND so.status <> 'CANCELLED' LIMIT 1) AS "salesOrderId"
      FROM po_item pi JOIN sku k ON k.id = pi.sku_id WHERE pi.po_id = ${id}::uuid ORDER BY k.name`);
    const salesOrders = await soList(s, sql`so.po_id = ${id}::uuid`);
    return { ...r[0], items, salesOrders };
  });

export const getPoFormData = (): Promise<Result<T.PoFormData>> =>
  run(async () => {
    const s = await session("CLIENT", "FOREMAN");
    const [clients, branches, sites, skus] = await Promise.all([
      master.listClients(), master.listClientBranches(), master.listSites(), master.listSku(),
    ]);
    return {
      clients: unwrap(clients),
      branches: unwrap(branches).map((b) => ({ id: b.id, clientId: b.clientId, name: b.name, address: b.address })),
      sites: unwrap(sites).filter((x) => s.role !== "FOREMAN" || x.id === s.siteId).map((x) => ({ id: x.id, code: x.code, name: x.name })),
      skus: unwrap(skus).map((k) => ({ id: k.id, code: k.code, name: k.name, unit: k.unit, category: k.category, currentPrice: k.currentPrice })),
    };
  });

const itemsSchema = z.array(z.object({ skuId: zid, quantity: z.number().positive("Jumlah harus lebih dari 0") }))
  .min(1, "Minimal satu item").refine((a) => new Set(a.map((i) => i.skuId)).size === a.length, "SKU yang sama tidak boleh dua kali");
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD");
const optText = z.string().trim().nullish().transform((v) => v || null);
const poBody = z.object({
  clientBranchId: zid, siteId: zid, poDate: dateStr.optional(),
  recipientName: optText, recipientPhone: optText, recipientAddress: optText, notes: optText, items: itemsSchema,
});

/** Harga SKU yang berlaku pada tanggal tertentu, atau null. */
async function priceOn(tx: Tx, skuId: string, date: string) {
  const r = await tx.$queryRaw<{ id: string; price: number }[]>(sql`
    SELECT id, price::float8 AS price FROM price WHERE sku_id = ${skuId}::uuid AND valid_from <= ${date}::date
    AND (valid_until IS NULL OR valid_until >= ${date}::date) ORDER BY valid_from DESC LIMIT 1`);
  return r[0] ?? null;
}

async function resolveItems(tx: Tx, items: T.PoItemInput[], date: string) {
  const skus = await tx.sku.findMany({ where: { id: { in: items.map((i) => i.skuId) } } });
  if (skus.length !== items.length) throw bad("Ada SKU yang tidak ditemukan.");
  const out = [];
  for (const it of items) {
    const price = await priceOn(tx, it.skuId, date);
    out.push({ sku_id: it.skuId, quantity: it.quantity, unit: skus.find((k) => k.id === it.skuId)!.unit, price_id: price?.id ?? null, unit_price: price?.price ?? null });
  }
  return out;
}

async function assertBranchSite(tx: Tx, s: SessionUser, clientId: string, branchId: string, siteId: string) {
  const br = await tx.client_branch.findUnique({ where: { id: branchId } });
  if (!br || br.client_id !== clientId) throw bad("Cabang tidak sesuai dengan client.");
  if (!(await tx.site.findUnique({ where: { id: siteId } }))) throw bad("Site tidak ditemukan.");
  if (s.role === "FOREMAN" && siteId !== s.siteId) throw forbidden("Foreman hanya dapat membuat pesanan untuk site-nya.");
}

export const createPo = (i: T.CreatePoInput & { clientId?: string; poNumber?: string }): Promise<Result<{ id: string; poNumber: string }>> =>
  run(async () => {
    const s = await session("CLIENT", "FOREMAN");
    const v = poBody.extend({ clientId: zid.optional(), poNumber: z.string().trim().min(1).max(40).optional() }).parse(i);
    const clientId = s.role === "CLIENT" ? s.clientId : v.clientId;
    if (!clientId) throw bad("Client wajib dipilih.");
    const poDate = v.poDate ?? new Date().toISOString().slice(0, 10);
    return prisma.$transaction(async (tx) => {
      await assertBranchSite(tx, s, clientId, v.clientBranchId, v.siteId);
      const items = await resolveItems(tx, v.items, poDate);
      const poNumber = v.poNumber ?? (await nextNumber(tx, "PO", "purchase_order.po_number"));
      if (await tx.purchase_order.findUnique({ where: { po_number: poNumber } })) throw conflict(`Nomor PO ${poNumber} sudah dipakai.`);
      const po = await tx.purchase_order.create({
        data: {
          po_number: poNumber, po_date: new Date(poDate), order_channel: s.role === "CLIENT" ? "DIGITAL" : "MANUAL",
          transaction_type: "Pembelian", client_id: clientId, client_branch_id: v.clientBranchId, site_id: v.siteId,
          recipient_name: v.recipientName, recipient_phone: v.recipientPhone, recipient_address: v.recipientAddress,
          notes: v.notes, status: "SUBMITTED", created_by: s.userId,
          po_item: { create: items },
        },
      });
      await writeAudit(tx, { entityType: "PO", entityId: po.id, fromStatus: null, toStatus: "SUBMITTED", actorId: s.userId });
      return { id: po.id, poNumber };
    });
  });

async function loadPoForEdit(tx: Tx, s: SessionUser, id: string) {
  assertUuid(id, "PO");
  const po = await tx.purchase_order.findUnique({ where: { id } });
  if (!po) throw notFound("PO tidak ditemukan.");
  if (!canSeePo(s, { clientId: po.client_id, siteId: po.site_id })) throw forbidden("Anda tidak berhak mengubah PO ini.");
  if (po.status !== "SUBMITTED") throw conflict("PO sudah diverifikasi atau dibatalkan, tidak dapat diubah.");
  return po;
}

export const updatePo = (i: T.UpdatePoInput): Promise<Result<{ id: string }>> =>
  run(async () => {
    const s = await session("CLIENT", "FOREMAN");
    const v = poBody.extend({ id: zid }).parse(i);
    return prisma.$transaction(async (tx) => {
      const po = await loadPoForEdit(tx, s, v.id);
      await assertBranchSite(tx, s, po.client_id, v.clientBranchId, v.siteId);
      const poDate = v.poDate ?? po.po_date.toISOString().slice(0, 10);
      const items = await resolveItems(tx, v.items, poDate);
      await tx.po_item.deleteMany({ where: { po_id: po.id } });
      await tx.purchase_order.update({
        where: { id: po.id },
        data: {
          po_date: new Date(poDate), client_branch_id: v.clientBranchId, site_id: v.siteId, recipient_name: v.recipientName,
          recipient_phone: v.recipientPhone, recipient_address: v.recipientAddress, notes: v.notes,
          po_item: { create: items },
        },
      });
      await writeAudit(tx, { entityType: "PO", entityId: po.id, fromStatus: "SUBMITTED", toStatus: "SUBMITTED", actorId: s.userId, note: "PO diubah" });
      return { id: po.id };
    });
  });

export const cancelPo = (i: { id: string; note?: string }): Promise<Result<{ id: string }>> =>
  run(async () => {
    const s = await session("CLIENT", "FOREMAN");
    return prisma.$transaction(async (tx) => {
      const po = await loadPoForEdit(tx, s, i.id);
      const r = await tx.purchase_order.updateMany({ where: { id: po.id, status: "SUBMITTED" }, data: { status: "CANCELLED" } });
      if (r.count === 0) throw conflict("Status PO sudah berubah.");
      await writeAudit(tx, { entityType: "PO", entityId: po.id, fromStatus: "SUBMITTED", toStatus: "CANCELLED", actorId: s.userId, note: i.note ?? null });
      return { id: po.id };
    });
  });

export const verifyPo = (i: { poId: string }): Promise<Result<{ id: string }>> =>
  run(async () => {
    const s = await session("MANAGEMENT");
    assertUuid(i.poId, "PO");
    return prisma.$transaction(async (tx) => {
      const po = await tx.purchase_order.findUnique({ where: { id: i.poId } });
      if (!po) throw notFound("PO tidak ditemukan.");
      const r = await tx.purchase_order.updateMany({
        where: { id: po.id, status: "SUBMITTED" }, data: { status: "VERIFIED", verified_by: s.userId, verified_at: new Date() },
      });
      if (r.count === 0) throw conflict("PO tidak berstatus Diajukan, tidak dapat diverifikasi.");
      await writeAudit(tx, { entityType: "PO", entityId: po.id, fromStatus: "SUBMITTED", toStatus: "VERIFIED", actorId: s.userId });
      return { id: po.id };
    });
  });

// ---------- SO ----------
export const splitToSo = (i: T.SplitToSoInput): Promise<Result<{ salesOrderIds: string[] }>> =>
  run(async () => {
    const s = await session("MANAGEMENT");
    const v = z.object({
      poId: zid,
      groups: z.array(z.object({ siteId: zid.optional(), transporterId: zid, poItemIds: z.array(zid).min(1) })).min(1),
    }).parse(i);
    return prisma.$transaction(async (tx) => {
      const po = await tx.purchase_order.findUnique({ where: { id: v.poId }, include: { po_item: true } });
      if (!po) throw notFound("PO tidak ditemukan.");
      if (po.status !== "VERIFIED" && po.status !== "PROCESSING") throw conflict("PO harus diverifikasi sebelum dipecah ke SO.");
      const poDate = po.po_date.toISOString().slice(0, 10);
      const taken = await tx.so_item.findMany({ where: { po_item_id: { in: po.po_item.map((x) => x.id) }, sales_order: { status: { not: "CANCELLED" } } }, select: { po_item_id: true } });
      const used = new Set(taken.map((t) => t.po_item_id));
      const seen = new Set<string>();
      const ids: string[] = [];
      for (const g of v.groups) {
        const items = g.poItemIds.map((pid) => po.po_item.find((x) => x.id === pid));
        if (items.some((x) => !x)) throw bad("Ada item yang bukan bagian dari PO ini.");
        for (const it of items) {
          if (used.has(it!.id) || seen.has(it!.id)) throw conflict("Ada item yang sudah dimasukkan ke SO lain.");
          seen.add(it!.id);
        }
        if (new Set(items.map((x) => x!.sku_id)).size > 1) throw bad("Satu SO hanya boleh berisi satu SKU. Pisahkan SKU yang berbeda ke SO berbeda.");
        const siteId = g.siteId ?? po.site_id;
        const sku = items[0]!.sku_id;
        const price = await priceOn(tx, sku, poDate);
        const oat = (await tx.$queryRaw<{ price: number }[]>(sql`
          SELECT price::float8 AS price FROM oat_price WHERE site_id = ${siteId}::uuid AND sku_id = ${sku}::uuid
          AND transporter_id = ${g.transporterId}::uuid AND valid_from <= ${poDate}::date
          AND (valid_until IS NULL OR valid_until >= ${poDate}::date) ORDER BY valid_from DESC LIMIT 1`))[0];
        if (!price) throw conflict("Harga SKU belum ada untuk tanggal PO ini. Lengkapi master harga lebih dulu.");
        if (!oat) throw conflict("Tarif OAT transportir belum ada untuk site dan SKU ini. Lengkapi master tarif lebih dulu.");
        const soNumber = await nextNumber(tx, "SO", "sales_order.so_number");
        const so = await tx.sales_order.create({
          data: {
            so_number: soNumber, po_id: po.id, site_id: siteId, transporter_id: g.transporterId, status: "CREATED", created_by: s.userId,
            so_item: { create: items.map((it) => ({ po_item_id: it!.id, quantity: it!.quantity, unit: it!.unit, unit_price: price.price, oat_price: oat.price, verified_by: s.userId })) },
          },
        });
        await writeAudit(tx, { entityType: "SO", entityId: so.id, fromStatus: null, toStatus: "CREATED", actorId: s.userId });
        ids.push(so.id);
      }
      if (po.status === "VERIFIED") {
        await tx.purchase_order.update({ where: { id: po.id }, data: { status: "PROCESSING" } });
        await writeAudit(tx, { entityType: "PO", entityId: po.id, fromStatus: "VERIFIED", toStatus: "PROCESSING", actorId: s.userId });
      }
      return { salesOrderIds: ids };
    });
  });

const SO_COLS = sql`
  so.id, so.so_number AS "soNumber", so.status::text AS status, so.site_id AS "siteId", st.name AS "siteName",
  so.transporter_id AS "transporterId", t.name AS "transporterName", so.po_id AS "poId", po.po_number AS "poNumber",
  po.client_id AS "clientId", c.name AS "clientName", x.name AS "skuName", x.qty AS quantity, x.unit,
  (SELECT sh.status::text FROM shipment sh WHERE sh.sales_order_id = so.id) AS "shipmentStatus"`;
const SO_FROM = sql`FROM sales_order so JOIN purchase_order po ON po.id = so.po_id JOIN client c ON c.id = po.client_id
  JOIN site st ON st.id = so.site_id JOIN transporter t ON t.id = so.transporter_id
  JOIN LATERAL (SELECT min(k.name) AS name, ${NM("sum(si.quantity)")} AS qty, min(si.unit) AS unit
    FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id JOIN sku k ON k.id = pi.sku_id WHERE si.sales_order_id = so.id) x ON true`;

async function soList(s: SessionUser, cond: ReturnType<typeof sql>) {
  return q<T.SoSummary>(sql`SELECT ${SO_COLS} ${SO_FROM} WHERE ${soScope(s)} AND ${cond} ORDER BY so.so_number`);
}

export const listSo = (f?: T.SoFilter): Promise<Result<Paged<T.SoSummary>>> =>
  run(async () => {
    const s = await session("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER");
    const p = pageOf(f);
    const conds = [soScope(s)];
    if (f?.status) conds.push(sql`so.status = ${f.status}::so_status_enum`);
    if (f?.poId) conds.push(sql`so.po_id = ${f.poId}::uuid`);
    if (f?.q?.trim()) conds.push(sql`(so.so_number ILIKE ${"%" + f.q.trim() + "%"} OR po.po_number ILIKE ${"%" + f.q.trim() + "%"})`);
    const w = where(conds);
    const [rows, total] = await Promise.all([
      q<T.SoSummary>(sql`SELECT ${SO_COLS} ${SO_FROM} WHERE ${w} ORDER BY so.so_number DESC LIMIT ${p.pageSize} OFFSET ${p.offset}`),
      q<{ n: number }>(sql`SELECT count(*)::int AS n ${SO_FROM} WHERE ${w}`),
    ]);
    return paged(rows, total[0].n, p);
  });

export const getSo = (id: string): Promise<Result<T.SoDetail>> =>
  run(async () => {
    const s = await session("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER");
    assertUuid(id, "SO");
    const core = await loadSoCore(prisma, id);
    if (!canAccessSo(s, core)) throw forbidden("Anda tidak berhak melihat SO ini.");
    const [head] = await q<T.SoSummary>(sql`SELECT ${SO_COLS} ${SO_FROM} WHERE so.id = ${id}::uuid`);
    const items = await q<T.SoItemRow>(sql`
      SELECT si.id, si.po_item_id AS "poItemId", k.name AS "skuName", ${NM("si.quantity")} AS quantity, si.unit,
        ${NM("si.unit_price")} AS "unitPrice", ${NM("si.oat_price")} AS "oatPrice"
      FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id JOIN sku k ON k.id = pi.sku_id WHERE si.sales_order_id = ${id}::uuid`);
    return { ...head, items, poDate: core.poDate };
  });

// ---------- Fungsi untuk modul lain (tx, melempar AppException) ----------
type Db = Tx | typeof prisma;

/** Muat inti SO. `lock` mengunci baris SO (FOR UPDATE) di dalam transaksi. */
export async function loadSoCore(db: Db, id: string, lock = false): Promise<T.SoCore> {
  assertUuid(id, "SO");
  const rows = await db.$queryRaw<T.SoCore[]>(sql`
    SELECT so.id, so.so_number AS "soNumber", so.status::text AS status, so.po_id AS "poId", po.po_number AS "poNumber",
      ${DT("po.po_date")} AS "poDate", so.site_id AS "siteId", so.transporter_id AS "transporterId", po.client_id AS "clientId",
      x.sku_id AS "skuId", x.name AS "skuName", x.qty AS quantity, x.unit, po.recipient_address AS destination
    FROM sales_order so JOIN purchase_order po ON po.id = so.po_id
    JOIN LATERAL (SELECT (array_agg(pi.sku_id))[1] AS sku_id, min(k.name) AS name, ${NM("sum(si.quantity)")} AS qty, min(si.unit) AS unit
      FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id JOIN sku k ON k.id = pi.sku_id WHERE si.sales_order_id = so.id) x ON true
    WHERE so.id = ${id}::uuid ${lock ? raw("FOR UPDATE OF so") : raw("")}`);
  if (!rows[0]) throw notFound("SO tidak ditemukan.");
  return rows[0];
}

/** Cakupan akses SO berdasarkan sesi. Driver diperiksa terpisah lewat shipment. */
export function canAccessSo(s: SessionUser, so: Pick<T.SoCore, "clientId" | "siteId" | "transporterId">): boolean {
  switch (s.role) {
    case "MANAGEMENT": return true;
    case "CLIENT": return so.clientId === s.clientId;
    case "FOREMAN": return so.siteId === s.siteId;
    case "TRANSPORTER": return so.transporterId === s.transporterId;
    default: return false;
  }
}

/** Mengubah status SO secara atomik dari status asal, menulis audit, dan menyelesaikan PO bila semua SO selesai. */
export async function setSoStatusTx(tx: Tx, actor: SessionUser, soId: string, from: T.SoStatus, to: T.SoStatus, note?: string): Promise<void> {
  const r = await tx.sales_order.updateMany({ where: { id: soId, status: from }, data: { status: to } });
  if (r.count === 0) throw conflict(`Status SO tidak valid untuk aksi ini (harus ${from}).`);
  await writeAudit(tx, { entityType: "SO", entityId: soId, fromStatus: from, toStatus: to, actorId: actor.userId, note: note ?? null });
  if (to === "COMPLETED" || to === "CANCELLED") await completePoIfDone(tx, actor, soId);
}

async function completePoIfDone(tx: Tx, actor: SessionUser, soId: string) {
  const so = await tx.sales_order.findUniqueOrThrow({ where: { id: soId } });
  const rows = await tx.$queryRaw<{ pending: number; done: number; unassigned: number }[]>(sql`
    SELECT (SELECT count(*) FROM sales_order WHERE po_id = ${so.po_id}::uuid AND status IN ('CREATED','LOADED'))::int AS pending,
           (SELECT count(*) FROM sales_order WHERE po_id = ${so.po_id}::uuid AND status = 'COMPLETED')::int AS done,
           (SELECT count(*) FROM po_item pi WHERE pi.po_id = ${so.po_id}::uuid AND NOT EXISTS (
              SELECT 1 FROM so_item si JOIN sales_order s2 ON s2.id = si.sales_order_id
              WHERE si.po_item_id = pi.id AND s2.status <> 'CANCELLED'))::int AS unassigned`);
  const c = rows[0];
  if (c.pending === 0 && c.done > 0 && c.unassigned === 0) {
    const r = await tx.purchase_order.updateMany({ where: { id: so.po_id, status: "PROCESSING" }, data: { status: "COMPLETED" } });
    if (r.count) await writeAudit(tx, { entityType: "PO", entityId: so.po_id, fromStatus: "PROCESSING", toStatus: "COMPLETED", actorId: actor.userId });
  }
}


/** Stub: pembatalan SO (Management) belum diimplementasikan. */
export const cancelSo = async (i: { id: string; note?: string }): Promise<Result<{ id: string }>> => {
  void i;
  return { ok: false, error: { code: "INTERNAL", message: "Belum diimplementasikan." } };
};
