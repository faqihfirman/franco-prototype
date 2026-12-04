import { listPoFor } from "@/features/ordering";
import type { PoFilter } from "@/features/ordering/types";
import { notFound, run, unwrap, type Paged, type Result } from "@/lib/result";
import { DT, NM, TS, assertUuid, needRole, poScope, q, sql, soScope } from "@/lib/sql";
import type * as T from "./types";

/** Pencarian PO dengan tahap terakhirnya (PO, SO, LO, DO, kirim, BAST, selesai). Hanya baca. */
export const searchPo = (f?: PoFilter): Promise<Result<Paged<T.PoSearchRow>>> =>
  run(async () => {
    const s = await needRole("CLIENT", "FOREMAN", "MANAGEMENT");
    const page = await listPoFor(s, f);
    if (page.rows.length === 0) return { ...page, rows: [] };
    const ids = page.rows.map((r) => r.id);
    const stages = await q<{ id: string; progress: T.PoSearchRow["progress"] }>(sql`
      SELECT po.id, CASE
        WHEN po.status = 'COMPLETED' THEN 'SELESAI'
        WHEN EXISTS (SELECT 1 FROM document d JOIN sales_order so ON so.id = d.sales_order_id WHERE so.po_id = po.id AND d.doc_type = 'BAST' AND d.status <> 'CANCELLED') THEN 'BAST'
        WHEN EXISTS (SELECT 1 FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id WHERE so.po_id = po.id) THEN 'KIRIM'
        WHEN EXISTS (SELECT 1 FROM document d JOIN sales_order so ON so.id = d.sales_order_id WHERE so.po_id = po.id AND d.doc_type = 'DO' AND d.status = 'ISSUED') THEN 'DO'
        WHEN EXISTS (SELECT 1 FROM document d JOIN sales_order so ON so.id = d.sales_order_id WHERE so.po_id = po.id AND d.doc_type = 'LO' AND d.status = 'ISSUED') THEN 'LO'
        WHEN EXISTS (SELECT 1 FROM sales_order so WHERE so.po_id = po.id) THEN 'SO' ELSE 'PO' END AS progress
      FROM purchase_order po WHERE po.id = ANY(${ids}::uuid[])`);
    const by = new Map(stages.map((x) => [x.id, x.progress]));
    return { ...page, rows: page.rows.map((r) => ({ ...r, progress: by.get(r.id) ?? "PO" })) };
  });

/** Rantai lengkap satu PO: SO, LO, SPP, DO, pengiriman, BAST, tanda tangan, OCR, stok, invoice, plus audit log. */
export const traceShipment = (i: T.TraceInput): Promise<Result<T.TraceResult>> =>
  run(async () => {
    const s = await needRole("CLIENT", "MANAGEMENT");
    let cond;
    if (i.poId) { assertUuid(i.poId, "PO"); cond = sql`po.id = ${i.poId}::uuid`; }
    else if (i.poNumber?.trim()) cond = sql`po.po_number = ${i.poNumber.trim().toUpperCase()}`;
    else if (i.shipmentId) { assertUuid(i.shipmentId, "Pengiriman"); cond = sql`po.id = (SELECT so.po_id FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id WHERE sh.id = ${i.shipmentId}::uuid)`; }
    else throw notFound("Isi nomor PO untuk menelusuri.");
    const pos = await q<T.TraceResult["po"] & { poDate: string }>(sql`
      SELECT po.id, po.po_number AS "poNumber", po.status::text AS status, c.name AS "clientName", ${DT("po.po_date")} AS "poDate"
      FROM purchase_order po JOIN client c ON c.id = po.client_id WHERE ${cond} AND ${poScope(s)}`);
    const po = pos[0];
    if (!po) throw notFound("PO tidak ditemukan.");

    const sos = await q<{ id: string; soNumber: string; status: string; at: string | null }>(sql`
      SELECT so.id, so.so_number AS "soNumber", so.status::text AS status,
        (SELECT ${TS("min(created_at)")} FROM audit_log WHERE entity_type = 'SO' AND entity_id = so.id) AS at
      FROM sales_order so WHERE so.po_id = ${po.id}::uuid ORDER BY so.so_number`);
    const soIds = sos.map((x) => x.id);

    const docs = soIds.length === 0 ? [] : await q<{ id: string; soId: string; type: string; number: string; status: string; date: string; qty: number | null; signed: string | null; ref: string | null }>(sql`
      SELECT d.id, d.sales_order_id AS "soId", d.doc_type::text AS type, d.doc_number AS number, d.status::text AS status, ${DT("d.doc_date")} AS date,
        COALESCE(${NM("lo.quantity")}, ${NM("sp.quantity")}, ${NM("dv.quantity")}, ${NM("b.amount_shipped")}) AS qty,
        (SELECT ${TS("g.signed_at")} FROM signature g WHERE g.document_id = d.id AND g.status = 'SIGNED' LIMIT 1) AS signed,
        (SELECT g.provider_ref FROM signature g WHERE g.document_id = d.id AND g.status = 'SIGNED' LIMIT 1) AS ref
      FROM document d LEFT JOIN loading_order lo ON lo.document_id = d.id LEFT JOIN spp sp ON sp.document_id = d.id
      LEFT JOIN delivery_order dv ON dv.document_id = d.id LEFT JOIN bast b ON b.document_id = d.id
      WHERE d.sales_order_id = ANY(${soIds}::uuid[]) ORDER BY d.doc_date, d.doc_type`);
    const ships = soIds.length === 0 ? [] : await q<{ id: string; soId: string; status: string; driver: string; plate: string; startedAt: string | null; endedAt: string | null }>(sql`
      SELECT sh.id, sh.sales_order_id AS "soId", sh.status::text AS status, dr.name AS driver, v.plate_number AS plate,
        ${TS("sh.started_at")} AS "startedAt", ${TS("sh.ended_at")} AS "endedAt"
      FROM shipment sh JOIN driver dr ON dr.id = sh.driver_id JOIN vehicle v ON v.id = sh.vehicle_id WHERE sh.sales_order_id = ANY(${soIds}::uuid[])`);
    const ocr = soIds.length === 0 ? [] : await q<{ docId: string; status: string; attempt: number }>(sql`
      SELECT f.document_id AS "docId", o.status::text AS status, o.attempt_count AS attempt FROM ocr_result o JOIN document_file f ON f.id = o.document_file_id
      JOIN document d ON d.id = f.document_id WHERE d.sales_order_id = ANY(${soIds}::uuid[]) ORDER BY o.processed_at NULLS FIRST`);
    const stock = soIds.length === 0 ? [] : await q<{ docId: string; qty: number; after: number; at: string }>(sql`
      SELECT m.bast_document_id AS "docId", ${NM("m.quantity")} AS qty, ${NM("m.balance_after")} AS after, ${TS("m.created_at")} AS at
      FROM stock_movement m JOIN document d ON d.id = m.bast_document_id WHERE d.sales_order_id = ANY(${soIds}::uuid[])`);
    const inv = soIds.length === 0 ? [] : await q<{ soId: string; number: string; type: string; status: string; amount: number }>(sql`
      SELECT ii.sales_order_id AS "soId", i.invoice_number AS number, i.invoice_type::text AS type, i.status::text AS status, ${NM("ii.amount")} AS amount
      FROM invoice_item ii JOIN invoice i ON i.id = ii.invoice_id WHERE ii.sales_order_id = ANY(${soIds}::uuid[]) ORDER BY i.invoice_type`);

    const salesOrders = sos.map((so): T.TraceResult["salesOrders"][number] => {
      const nodes: T.TraceNode[] = [{ kind: "SO", id: so.id, label: so.soNumber, status: so.status, at: so.at, detail: null }];
      for (const d of docs.filter((x) => x.soId === so.id)) {
        const qty = d.qty == null ? null : `${d.qty} L`;
        if (d.type === "LO" || d.type === "SPP" || d.type === "DO") nodes.push({ kind: d.type, id: d.id, label: d.number, status: d.status, at: d.date, detail: qty });
        if (d.type === "BAST") {
          nodes.push({ kind: "BAST", id: d.id, label: d.number, status: d.status, at: d.date, detail: qty });
          nodes.push({ kind: "SIGNATURE", id: `${d.id}-sig`, label: d.signed ? "Ditandatangani" : "Menunggu tanda tangan", status: d.signed ? "SIGNED" : "PENDING", at: d.signed, detail: d.ref });
          for (const o of ocr.filter((x) => x.docId === d.id)) nodes.push({ kind: "OCR", id: `${d.id}-ocr`, label: "OCR foto BAST", status: o.status, at: null, detail: `${o.attempt} percobaan` });
          for (const m of stock.filter((x) => x.docId === d.id)) nodes.push({ kind: "STOCK", id: `${d.id}-stock`, label: "Stok keluar", status: "OUT", at: m.at, detail: `${m.qty} L, saldo ${m.after} L` });
        }
      }
      for (const sh of ships.filter((x) => x.soId === so.id)) {
        nodes.push({ kind: "SHIPMENT", id: sh.id, label: `${sh.plate}, ${sh.driver}`, status: sh.status, at: sh.endedAt ?? sh.startedAt, detail: null });
      }
      for (const iv of inv.filter((x) => x.soId === so.id)) nodes.push({ kind: "INVOICE", id: `${iv.number}-${iv.type}`, label: iv.number, status: iv.status, at: null, detail: `${iv.type === "CLIENT" ? "Client" : "Transportir"}, Rp ${iv.amount}` });
      const order = ["SO", "LO", "SPP", "DO", "SHIPMENT", "BAST", "SIGNATURE", "OCR", "STOCK", "INVOICE"];
      nodes.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
      return { id: so.id, soNumber: so.soNumber, nodes };
    });

    const entityIds = [po.id, ...soIds, ...docs.map((d) => d.id), ...ships.map((x) => x.id)];
    const audit = await q<T.TraceResult["audit"][number]>(sql`
      SELECT a.entity_type AS "entityType", a.entity_id AS "entityId", a.from_status AS "fromStatus", a.to_status AS "toStatus", u.name AS "actorName", a.note, ${TS("a.created_at")} AS "createdAt"
      FROM audit_log a JOIN app_user u ON u.id = a.actor_id WHERE a.entity_id = ANY(${entityIds}::uuid[]) ORDER BY a.created_at`);
    return { po: { id: po.id, poNumber: po.poNumber, status: po.status, clientName: po.clientName }, salesOrders, audit };
  });

/** Angka ringkasan beranda sesuai peran. Cakupan data dari sesi. */
export const dashboardSummary = (): Promise<Result<T.DashboardSummary>> =>
  run(async () => {
    const s = await needRole("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER");
    const ops = s.role === "FOREMAN" || s.role === "MANAGEMENT";
    const poRows = s.role === "TRANSPORTER" ? [] : await q<{ k: string; n: number }>(sql`SELECT po.status::text AS k, count(*)::int AS n FROM purchase_order po WHERE ${poScope(s)} GROUP BY 1`);
    const soRows = await q<{ k: string; n: number }>(sql`SELECT so.status::text AS k, count(*)::int AS n FROM sales_order so JOIN purchase_order po ON po.id = so.po_id WHERE ${soScope(s)} GROUP BY 1`);
    const ship = await q<{ active: number; today: number }>(sql`
      SELECT count(*) FILTER (WHERE sh.status = 'STARTED')::int AS active,
        count(*) FILTER (WHERE sh.started_at IS NOT NULL AND (sh.started_at AT TIME ZONE 'Asia/Jakarta')::date = (now() AT TIME ZONE 'Asia/Jakarta')::date)::int AS today
      FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id JOIN purchase_order po ON po.id = so.po_id WHERE ${soScope(s)}`);
    const sig = s.role === "TRANSPORTER" ? [{ n: 0 }] : await q<{ n: number }>(sql`
      SELECT count(*)::int AS n FROM document d JOIN sales_order so ON so.id = d.sales_order_id JOIN purchase_order po ON po.id = so.po_id
      WHERE d.doc_type = 'BAST' AND d.status = 'ISSUED' AND ${soScope(s)}
        AND NOT EXISTS (SELECT 1 FROM signature g WHERE g.document_id = d.id AND g.status = 'SIGNED')`);
    const low = ops ? await q<{ n: number }>(sql`
      SELECT count(*)::int AS n FROM stock_balance sb WHERE ${s.role === "FOREMAN" ? sql`sb.site_id = ${s.siteId}::uuid` : sql`TRUE`}
        AND sb.quantity - COALESCE((SELECT sum(lo.quantity) FROM loading_order lo JOIN document d ON d.id = lo.document_id AND d.status = 'ISSUED'
          JOIN sales_order so ON so.id = d.sales_order_id AND so.site_id = sb.site_id
          WHERE EXISTS (SELECT 1 FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id WHERE si.sales_order_id = so.id AND pi.sku_id = sb.sku_id)
            AND NOT EXISTS (SELECT 1 FROM document b JOIN signature g ON g.document_id = b.id AND g.status = 'SIGNED' WHERE b.sales_order_id = so.id AND b.doc_type = 'BAST')), 0) < sb.min_quantity`) : [{ n: 0 }];
    const ocrFailed = ops ? await q<{ n: number }>(sql`
      SELECT count(*)::int AS n FROM ocr_result o JOIN document_file f ON f.id = o.document_file_id JOIN document d ON d.id = f.document_id
      JOIN sales_order so ON so.id = d.sales_order_id WHERE o.status = 'FAILED' AND ${s.role === "FOREMAN" ? sql`so.site_id = ${s.siteId}::uuid` : sql`TRUE`}`) : [{ n: 0 }];
    const invScope = s.role === "MANAGEMENT" ? sql`TRUE` : s.role === "CLIENT" ? sql`i.invoice_type = 'CLIENT' AND i.client_id = ${s.clientId}::uuid`
      : s.role === "TRANSPORTER" ? sql`i.invoice_type = 'TRANSPORTER' AND i.transporter_id = ${s.transporterId}::uuid` : sql`FALSE`;
    const inv = await q<{ draft: number; open: number; unpaid: number }>(sql`
      SELECT count(*) FILTER (WHERE i.status = 'DRAFT')::int AS draft, count(*) FILTER (WHERE i.status <> 'PAID')::int AS open,
        COALESCE(sum(i.total_amount) FILTER (WHERE i.status = 'ISSUED'), 0)::float8 AS unpaid FROM invoice i WHERE ${invScope}`);
    const rec = (rows: { k: string; n: number }[]) => Object.fromEntries(rows.map((r) => [r.k, r.n]));
    return {
      role: s.role, poByStatus: rec(poRows), soByStatus: rec(soRows), shipmentsActive: ship[0]?.active ?? 0, shipmentsToday: ship[0]?.today ?? 0,
      lowStockCount: low[0]?.n ?? 0, ocrFailedCount: ocrFailed[0]?.n ?? 0, pendingSignatureCount: sig[0]?.n ?? 0,
      // Client melihat invoice yang belum lunas, Management melihat draf.
      invoiceDraftCount: s.role === "MANAGEMENT" ? inv[0]?.draft ?? 0 : inv[0]?.open ?? 0, invoiceUnpaidTotal: inv[0]?.unpaid ?? 0,
    };
  });

// ---------- Dashboard interaktif ----------
const STUCK_DAYS = 3;
const DAY_MS = 86400000;

function addDays(iso: string, n: number): string {
  return new Date(new Date(`${iso}T00:00:00Z`).getTime() + n * DAY_MS).toISOString().slice(0, 10);
}
function datesBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Rentang dari parameter URL. Tidak dikenal berarti 30 hari. Pembanding: periode sama panjang tepat sebelumnya. */
/** Tanggal enam bulan setelah `d` (batas atas rentang kustom). */
function sixMonthsAfter(d: string): string {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCMonth(x.getUTCMonth() + 6);
  return x.toISOString().slice(0, 10);
}

function resolveRange(raw: string | undefined, today: string, cf?: string, ct?: string) {
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  // Rentang kustom dari kalender: valid bila format benar, awal <= akhir, akhir tidak melewati hari ini, maksimal enam bulan.
  if (raw === "custom" && cf && ct && ISO.test(cf) && ISO.test(ct) && cf <= ct && ct <= today && ct <= sixMonthsAfter(cf)) {
    const days = datesBetween(cf, ct).length;
    const prevTo = addDays(cf, -1);
    return { range: "custom" as T.RangeKey, from: cf, to: ct, prevFrom: addDays(prevTo, -(days - 1)), prevTo };
  }
  const range: T.RangeKey = raw === "7" || raw === "30" || raw === "90" || raw === "180" || raw === "ytd" ? raw : "30";
  const from = range === "ytd" ? `${today.slice(0, 4)}-01-01` : addDays(today, -(Number(range) - 1));
  const days = datesBetween(from, today).length;
  const prevTo = addDays(from, -1);
  return { range, from, to: today, prevFrom: addDays(prevTo, -(days - 1)), prevTo };
}

/**
 * Data dashboard satu pintu. Cakupan dari sesi server: Client hanya PO-nya, Foreman hanya site-nya,
 * Transportir hanya SO-nya. Filter site dan client hanya berlaku untuk Management, selain itu diabaikan.
 */
export const dashboardData = (f?: T.DashboardFilter): Promise<Result<T.DashboardData>> =>
  run(async () => {
    const s = await needRole("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER");
    const isTr = s.role === "TRANSPORTER";
    const todayRow = await q<{ d: string }>(sql`SELECT to_char((now() AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS d`);
    const r = resolveRange(f?.range, todayRow[0].d, f?.from, f?.to);
    const mg = s.role === "MANAGEMENT";
    if (f?.siteId) assertUuid(f.siteId, "Site");
    if (f?.clientId) assertUuid(f.clientId, "Client");

    // Cakupan: PO untuk metrik berbasis PO, SO untuk metrik berbasis pengiriman dan BAST.
    const extraPo = [mg && f?.siteId ? sql`po.site_id = ${f.siteId}::uuid` : sql`TRUE`, mg && f?.clientId ? sql`po.client_id = ${f.clientId}::uuid` : sql`TRUE`];
    const poW = (a: string, b: string) => sql`${poScope(s)} AND ${extraPo[0]} AND ${extraPo[1]} AND po.po_date BETWEEN ${a}::date AND ${b}::date`;
    const soW = sql`${soScope(s)} AND ${mg && f?.siteId ? sql`so.site_id = ${f.siteId}::uuid` : sql`TRUE`} AND ${extraPo[1]}`;
    const signedOn = (a: string, b: string) => sql`(g.signed_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN ${a}::date AND ${b}::date`;
    const SIGNED = sql`FROM bast b JOIN document d ON d.id = b.document_id AND d.status <> 'CANCELLED'
      JOIN signature g ON g.document_id = d.id AND g.status = 'SIGNED'
      JOIN sales_order so ON so.id = d.sales_order_id JOIN purchase_order po ON po.id = so.po_id`;

    async function period(a: string, b: string) {
      const orders = isTr
        ? await q<{ n: number; value: number; done: number; live: number }>(sql`
            SELECT count(*)::int AS n, 0::float8 AS value, 0::int AS done, 0::int AS live
            FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id JOIN purchase_order po ON po.id = so.po_id
            WHERE ${soW} AND sh.started_at IS NOT NULL AND (sh.started_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN ${a}::date AND ${b}::date`)
        : await q<{ n: number; value: number; done: number; live: number }>(sql`
            SELECT count(*)::int AS n, COALESCE(sum(v.val) FILTER (WHERE po.status <> 'CANCELLED'), 0)::float8 AS value,
              count(*) FILTER (WHERE po.status = 'COMPLETED')::int AS done, count(*) FILTER (WHERE po.status <> 'CANCELLED')::int AS live
            FROM purchase_order po LEFT JOIN LATERAL (SELECT sum(quantity * COALESCE(unit_price, 0)) AS val FROM po_item WHERE po_id = po.id) v ON true
            WHERE ${poW(a, b)}`);
      const del = await q<{ volume: number; oat: number; hours: number | null }>(sql`
        SELECT COALESCE(sum(b.amount_shipped), 0)::float8 AS volume,
          COALESCE(sum((SELECT sum(quantity * oat_price) FROM so_item WHERE sales_order_id = so.id)), 0)::float8 AS oat,
          avg(extract(epoch FROM g.signed_at - (SELECT min(created_at) FROM audit_log WHERE entity_type = 'PO' AND entity_id = po.id)) / 3600)::float8 AS hours
        ${SIGNED} WHERE ${soW} AND ${signedOn(a, b)}`);
      const o = orders[0], dl = del[0];
      return {
        orders: o.n, value: isTr ? dl.oat : o.value, volume: dl.volume,
        completion: isTr || o.live === 0 ? null : Math.round((o.done / o.live) * 100), hours: isTr ? null : dl.hours,
      };
    }
    const [cur, prev] = await Promise.all([period(r.from, r.to), period(r.prevFrom, r.prevTo)]);
    const pair = (a: number | null, b: number | null): T.KpiPair => ({ value: a, prev: b });

    async function daily(a: string, b: string) {
      const [ord, vol] = await Promise.all([
        isTr
          ? q<{ d: string; n: number }>(sql`SELECT to_char((sh.started_at AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS d, count(*)::int AS n
              FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id JOIN purchase_order po ON po.id = so.po_id
              WHERE ${soW} AND sh.started_at IS NOT NULL AND (sh.started_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN ${a}::date AND ${b}::date GROUP BY 1`)
          : q<{ d: string; n: number }>(sql`SELECT to_char(po.po_date, 'YYYY-MM-DD') AS d, count(*)::int AS n FROM purchase_order po WHERE ${poW(a, b)} GROUP BY 1`),
        q<{ d: string; v: number }>(sql`SELECT to_char((g.signed_at AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS d, sum(b.amount_shipped)::float8 AS v
          ${SIGNED} WHERE ${soW} AND ${signedOn(a, b)} GROUP BY 1`),
      ]);
      const o = new Map(ord.map((x) => [x.d, x.n])), v = new Map(vol.map((x) => [x.d, x.v]));
      return datesBetween(a, b).map((d) => ({ orders: o.get(d) ?? 0, volume: v.get(d) ?? 0 }));
    }
    const [dc, dp] = await Promise.all([daily(r.from, r.to), daily(r.prevFrom, r.prevTo)]);
    const dates = datesBetween(r.from, r.to);
    const trend: T.TrendPoint[] = dates.map((date, i) => ({ date, orders: dc[i].orders, volume: dc[i].volume, prevOrders: dp[i]?.orders ?? 0, prevVolume: dp[i]?.volume ?? 0 }));

    // Corong: PO untuk Client, Foreman, Management. Pengiriman untuk Transportir.
    const qs = (extra = "") => `from=${r.from}&to=${r.to}${extra}`;
    let funnel: T.DashboardData["funnel"];
    if (isTr) {
      const c = await q<{ wait: number; assigned: number; accepted: number; started: number; done: number }>(sql`
        SELECT (SELECT count(*) FROM sales_order so JOIN purchase_order po ON po.id = so.po_id WHERE so.status = 'LOADED' AND ${soScope(s)}
                  AND EXISTS (SELECT 1 FROM document d WHERE d.sales_order_id = so.id AND d.doc_type = 'DO' AND d.status = 'ISSUED')
                  AND NOT EXISTS (SELECT 1 FROM shipment x WHERE x.sales_order_id = so.id))::int AS wait,
          count(*) FILTER (WHERE sh.status = 'ASSIGNED')::int AS assigned, count(*) FILTER (WHERE sh.status = 'ACCEPTED')::int AS accepted,
          count(*) FILTER (WHERE sh.status = 'STARTED')::int AS started, count(*) FILTER (WHERE sh.status = 'COMPLETED')::int AS done
        FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id JOIN purchase_order po ON po.id = so.po_id WHERE ${soScope(s)}`);
      const x = c[0];
      funnel = { title: "Status penugasan", stages: [
        { key: "wait", label: "Menunggu penugasan", count: x.wait, stuck: 0, href: "/penugasan" },
        { key: "assigned", label: "Ditugaskan", count: x.assigned, stuck: 0, href: "/penugasan" },
        { key: "accepted", label: "Diterima driver", count: x.accepted, stuck: 0, href: "/penugasan" },
        { key: "started", label: "Dalam perjalanan", count: x.started, stuck: 0, href: "/penugasan" },
        { key: "done", label: "Selesai", count: x.done, stuck: 0, href: "/penugasan" },
      ] };
    } else {
      const c = await q<Record<string, number>>(sql`
        WITH p AS (
          SELECT po.id, po.status::text AS status, po.verified_at IS NOT NULL AS ver,
            EXISTS (SELECT 1 FROM sales_order so WHERE so.po_id = po.id) AS has_so,
            EXISTS (SELECT 1 FROM document d JOIN sales_order so ON so.id = d.sales_order_id WHERE so.po_id = po.id AND d.doc_type = 'LO' AND d.status <> 'CANCELLED') AS has_lo,
            EXISTS (SELECT 1 FROM document d JOIN sales_order so ON so.id = d.sales_order_id WHERE so.po_id = po.id AND d.doc_type = 'DO' AND d.status <> 'CANCELLED') AS has_do,
            EXISTS (SELECT 1 FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id WHERE so.po_id = po.id) AS has_ship,
            EXISTS (SELECT 1 FROM document d JOIN sales_order so ON so.id = d.sales_order_id WHERE so.po_id = po.id AND d.doc_type = 'BAST' AND d.status <> 'CANCELLED') AS has_bast,
            (SELECT max(a.created_at) FROM audit_log a WHERE a.entity_id = po.id
               OR a.entity_id IN (SELECT so.id FROM sales_order so WHERE so.po_id = po.id)
               OR a.entity_id IN (SELECT d.id FROM document d JOIN sales_order so ON so.id = d.sales_order_id WHERE so.po_id = po.id)
               OR a.entity_id IN (SELECT sh.id FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id WHERE so.po_id = po.id)) AS last_at
          FROM purchase_order po WHERE ${poW(r.from, r.to)} AND po.status <> 'CANCELLED'
        ), q AS (
          SELECT *, CASE WHEN status = 'COMPLETED' THEN 'done' WHEN has_bast THEN 'bast' WHEN has_ship THEN 'ship' WHEN has_do THEN 'do'
                         WHEN has_lo THEN 'lo' WHEN has_so THEN 'so' WHEN ver THEN 'verified' ELSE 'po' END AS stage,
                 status NOT IN ('COMPLETED') AND last_at < now() - make_interval(days => ${STUCK_DAYS}) AS stuck FROM p)
        SELECT count(*)::int AS po, count(*) FILTER (WHERE ver)::int AS verified, count(*) FILTER (WHERE has_so)::int AS so,
          count(*) FILTER (WHERE has_lo)::int AS lo, count(*) FILTER (WHERE has_do)::int AS "do", count(*) FILTER (WHERE has_ship)::int AS ship,
          count(*) FILTER (WHERE has_bast)::int AS bast, count(*) FILTER (WHERE status = 'COMPLETED')::int AS done,
          count(*) FILTER (WHERE stuck AND stage = 'po')::int AS s_po, count(*) FILTER (WHERE stuck AND stage = 'verified')::int AS s_verified,
          count(*) FILTER (WHERE stuck AND stage = 'so')::int AS s_so, count(*) FILTER (WHERE stuck AND stage = 'lo')::int AS s_lo,
          count(*) FILTER (WHERE stuck AND stage = 'do')::int AS s_do, count(*) FILTER (WHERE stuck AND stage = 'ship')::int AS s_ship,
          count(*) FILTER (WHERE stuck AND stage = 'bast')::int AS s_bast
        FROM q`);
      const x = c[0];
      const st = (key: string, label: string, href: string): T.FunnelStage => ({ key, label, count: x[key] ?? 0, stuck: x[`s_${key}`] ?? 0, href });
      funnel = { title: "Corong order", stages: [
        st("po", "PO diajukan", `/laporan?${qs()}`), st("verified", "Terverifikasi", `/laporan?${qs()}`), st("so", "Dipecah ke SO", `/laporan?${qs()}`),
        st("lo", "LO terbit", `/lo`), st("do", "DO terbit", `/dokumen?`), st("ship", "Dikirim", `/armada`), st("bast", "BAST terbit", `/dokumen`),
        st("done", "Selesai", `/laporan?${qs("&status=COMPLETED")}`),
      ] };
    }

    // Distribusi volume terkirim (BAST ditandatangani pada periode).
    const siteHref = (id: string) => (s.role === "CLIENT" || isTr ? null : `/laporan?${qs(`&site=${id}`)}`);
    const bySite = await q<T.RankRow>(sql`
      SELECT st.id, st.name, sum(b.amount_shipped)::float8 AS value, NULL::text AS href
      ${SIGNED} JOIN site st ON st.id = so.site_id WHERE ${soW} AND ${signedOn(r.from, r.to)} GROUP BY st.id, st.name ORDER BY value DESC LIMIT 8`);
    const bySkuGroup = await q<T.RankRow>(sql`
      SELECT k.category::text AS id, k.category::text AS name, sum(si.quantity)::float8 AS value, NULL::text AS href
      ${SIGNED} JOIN so_item si ON si.sales_order_id = so.id JOIN po_item pi ON pi.id = si.po_item_id JOIN sku k ON k.id = pi.sku_id
      WHERE ${soW} AND ${signedOn(r.from, r.to)} GROUP BY k.category ORDER BY value DESC`);
    const topClients = s.role === "MANAGEMENT" || s.role === "FOREMAN" ? await q<T.RankRow>(sql`
      SELECT c.id, c.name, COALESCE(sum(v.val), 0)::float8 AS value, NULL::text AS href
      FROM purchase_order po JOIN client c ON c.id = po.client_id
      LEFT JOIN LATERAL (SELECT sum(quantity * COALESCE(unit_price, 0)) AS val FROM po_item WHERE po_id = po.id) v ON true
      WHERE ${poW(r.from, r.to)} AND po.status <> 'CANCELLED' GROUP BY c.id, c.name ORDER BY value DESC LIMIT 5`) : [];

    const mixRows = isTr ? [] : await q<{ k: string; n: number }>(sql`SELECT po.status::text AS k, count(*)::int AS n FROM purchase_order po WHERE ${poW(r.from, r.to)} GROUP BY 1`);
    const recentPo = isTr ? [] : await q<T.RecentPo>(sql`
      SELECT po.id, po.po_number AS "poNumber", to_char(po.po_date, 'YYYY-MM-DD') AS date, c.name AS client, po.status::text AS status, COALESCE(v.val, 0)::float8 AS value
      FROM purchase_order po JOIN client c ON c.id = po.client_id
      LEFT JOIN LATERAL (SELECT sum(quantity * COALESCE(unit_price, 0)) AS val FROM po_item WHERE po_id = po.id) v ON true
      WHERE ${poW(r.from, r.to)} ORDER BY po.po_date DESC, po.po_number DESC LIMIT 6`);

    // Antrean kerja per peran.
    const opsRow = await q<{ a: number; b: number; c: number }>(sql`
      SELECT count(*) FILTER (WHERE so.status = 'CREATED')::int AS a,
        count(*) FILTER (WHERE so.status = 'LOADED' AND EXISTS (SELECT 1 FROM document d WHERE d.sales_order_id = so.id AND d.doc_type = 'LO' AND d.status = 'ISSUED')
          AND NOT EXISTS (SELECT 1 FROM document d WHERE d.sales_order_id = so.id AND d.doc_type = 'DO' AND d.status = 'ISSUED'))::int AS b,
        count(*) FILTER (WHERE so.status = 'LOADED' AND EXISTS (SELECT 1 FROM document d WHERE d.sales_order_id = so.id AND d.doc_type = 'DO' AND d.status = 'ISSUED')
          AND NOT EXISTS (SELECT 1 FROM shipment x WHERE x.sales_order_id = so.id))::int AS c
      FROM sales_order so JOIN purchase_order po ON po.id = so.po_id WHERE ${soScope(s)}`);
    const summary = unwrap(await dashboardSummary());

    return {
      role: s.role, ...r, ordersLabel: isTr ? "Pengiriman dimulai" : "PO masuk",
      kpi: {
        orders: pair(cur.orders, prev.orders), value: pair(cur.value, prev.value), volume: pair(cur.volume, prev.volume),
        completion: isTr ? { value: null, prev: null } : pair(cur.completion, prev.completion),
        cycleHours: isTr ? { value: null, prev: null } : pair(cur.hours == null ? null : Math.round(cur.hours * 10) / 10, prev.hours == null ? null : Math.round(prev.hours * 10) / 10),
      },
      trend, funnel,
      bySite: bySite.map((x) => ({ ...x, href: siteHref(x.id) })), bySkuGroup, topClients,
      poStatusMix: Object.fromEntries(mixRows.map((x) => [x.k, x.n])), recentPo,
      ops: { soAwaitingLo: opsRow[0].a, loAwaitingDoc: opsRow[0].b, awaitingAssign: opsRow[0].c, stuckDays: STUCK_DAYS },
      summary,
    };
  });
