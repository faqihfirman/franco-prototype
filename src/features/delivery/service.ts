import { Prisma } from "@prisma/client";
import { z } from "zod";
import { zid } from "@/lib/zod-ids";
import { writeAudit } from "@/features/identity";
import { nextNumber } from "@/lib/numbering";
import { prisma } from "@/lib/prisma";
import { bad, conflict, forbidden, notFound, run, type Paged, type Result } from "@/lib/result";
import { distanceKm } from "@/lib/geo";
import { NM, TS, assertUuid, needRole, pageOf, paged, q, sql, soScope, where } from "@/lib/sql";
import type * as T from "./types";

const SHIP_SELECT = sql`
  SELECT sh.id, so.id AS "salesOrderId", so.so_number AS "soNumber", po.po_number AS "poNumber", sh.status::text AS status,
    c.name AS "clientName", st.name AS "siteName", po.recipient_address AS destination, x.name AS "skuName",
    x.qty AS quantity, x.unit, so.transporter_id AS "transporterId", tr.name AS "transporterName",
    sh.driver_id AS "driverId", dr.name AS "driverName", sh.vehicle_id AS "vehicleId", v.plate_number AS "plateNumber",
    ${TS("sh.accepted_at")} AS "acceptedAt", ${TS("sh.started_at")} AS "startedAt", ${TS("sh.ended_at")} AS "endedAt",
    (SELECT d.id FROM document d WHERE d.sales_order_id = so.id AND d.doc_type = 'BAST' AND d.status <> 'CANCELLED' LIMIT 1) AS "bastId"
  FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id JOIN purchase_order po ON po.id = so.po_id
  JOIN client c ON c.id = po.client_id JOIN site st ON st.id = so.site_id JOIN transporter tr ON tr.id = so.transporter_id
  JOIN driver dr ON dr.id = sh.driver_id JOIN vehicle v ON v.id = sh.vehicle_id
  JOIN LATERAL (SELECT min(k.name) AS name, ${NM("sum(si.quantity)")} AS qty, min(si.unit) AS unit
    FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id JOIN sku k ON k.id = pi.sku_id WHERE si.sales_order_id = so.id) x ON true`;

export const listShipments = (f?: T.ShipmentFilter): Promise<Result<Paged<T.ShipmentRow>>> =>
  run(async () => {
    const s = await needRole("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER", "DRIVER");
    const p = pageOf(f);
    const conds = [soScope(s)];
    if (f?.status) conds.push(sql`sh.status = ${f.status}::shipment_status_enum`);
    const w = where(conds);
    const [rows, total] = await Promise.all([
      q<T.ShipmentRow>(sql`${SHIP_SELECT} WHERE ${w} ORDER BY sh.started_at DESC NULLS FIRST, so.so_number DESC LIMIT ${p.pageSize} OFFSET ${p.offset}`),
      q<{ n: number }>(sql`SELECT count(*)::int AS n FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id
        JOIN purchase_order po ON po.id = so.po_id WHERE ${w}`),
    ]);
    return paged(rows, total[0]?.n ?? 0, p);
  });

export const getShipment = (id: string): Promise<Result<T.ShipmentRow>> =>
  run(async () => {
    const s = await needRole("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER", "DRIVER");
    assertUuid(id, "Pengiriman");
    const rows = await q<T.ShipmentRow>(sql`${SHIP_SELECT} WHERE sh.id = ${id}::uuid AND ${soScope(s)}`);
    if (!rows[0]) throw notFound("Pengiriman tidak ditemukan.");
    return rows[0];
  });

/** SO dengan DO terbit yang belum punya pengiriman. Transportir hanya SO miliknya. */
export const listPendingAssignments = (): Promise<Result<T.PendingAssignment[]>> =>
  run(async () => {
    const s = await needRole("TRANSPORTER", "MANAGEMENT");
    const scope = s.role === "TRANSPORTER" ? sql`so.transporter_id = ${s.transporterId}::uuid` : sql`TRUE`;
    return q<T.PendingAssignment>(sql`
      SELECT so.id AS "salesOrderId", so.so_number AS "soNumber", po.po_number AS "poNumber", c.name AS "clientName", st.name AS "siteName",
        po.recipient_address AS destination, x.name AS "skuName", x.qty AS quantity, x.unit, dd.id AS "doDocumentId"
      FROM sales_order so JOIN purchase_order po ON po.id = so.po_id JOIN client c ON c.id = po.client_id JOIN site st ON st.id = so.site_id
      JOIN document dd ON dd.sales_order_id = so.id AND dd.doc_type = 'DO' AND dd.status = 'ISSUED'
      JOIN LATERAL (SELECT min(k.name) AS name, ${NM("sum(si.quantity)")} AS qty, min(si.unit) AS unit
        FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id JOIN sku k ON k.id = pi.sku_id WHERE si.sales_order_id = so.id) x ON true
      WHERE ${scope} AND so.status = 'LOADED' AND NOT EXISTS (SELECT 1 FROM shipment sh WHERE sh.sales_order_id = so.id)
      ORDER BY so.so_number`);
  });

export const getAssignOptions = (): Promise<Result<T.AssignOptions>> =>
  run(async () => {
    const s = await needRole("TRANSPORTER");
    const [drivers, vehicles] = await Promise.all([
      q<{ id: string; name: string }>(sql`SELECT id, name FROM driver WHERE transporter_id = ${s.transporterId}::uuid ORDER BY name`),
      q<{ id: string; plateNumber: string; capacityLiter: number | null }>(sql`
        SELECT id, plate_number AS "plateNumber", ${NM("capacity_liter")} AS "capacityLiter" FROM vehicle WHERE transporter_id = ${s.transporterId}::uuid ORDER BY plate_number`),
    ]);
    return { drivers, vehicles };
  });

/** Transportir menugaskan driver dan kendaraan miliknya ke SO yang DO-nya sudah terbit. */
export const assign = (i: T.AssignInput): Promise<Result<{ shipmentId: string }>> =>
  run(async () => {
    const s = await needRole("TRANSPORTER");
    const v = z.object({ salesOrderId: zid, driverId: zid, vehicleId: zid }).parse(i);
    return prisma.$transaction(async (tx) => {
      const so = await tx.sales_order.findUnique({ where: { id: v.salesOrderId } });
      if (!so || so.transporter_id !== s.transporterId) throw forbidden("SO ini bukan milik transportir Anda.");
      if (so.status !== "LOADED") throw conflict("SO belum siap dikirim (LO belum terbit).");
      if ((await tx.document.count({ where: { sales_order_id: so.id, doc_type: "DO", status: "ISSUED" } })) === 0) throw conflict("DO belum terbit untuk SO ini.");
      const [driver, vehicle] = await Promise.all([tx.driver.findUnique({ where: { id: v.driverId } }), tx.vehicle.findUnique({ where: { id: v.vehicleId } })]);
      if (!driver || driver.transporter_id !== s.transporterId) throw forbidden("Driver bukan milik transportir Anda.");
      if (!vehicle || vehicle.transporter_id !== s.transporterId) throw forbidden("Kendaraan bukan milik transportir Anda.");
      if (await tx.shipment.findUnique({ where: { sales_order_id: so.id } })) throw conflict("SO ini sudah punya pengiriman.");
      const sh = await tx.shipment.create({ data: { sales_order_id: so.id, driver_id: v.driverId, vehicle_id: v.vehicleId, status: "ASSIGNED" } });
      await writeAudit(tx, { entityType: "SHIPMENT", entityId: sh.id, fromStatus: null, toStatus: "ASSIGNED", actorId: s.userId });
      return { shipmentId: sh.id };
    });
  });

type Step = { from: "ASSIGNED" | "ACCEPTED" | "STARTED"; to: "ACCEPTED" | "STARTED" | "COMPLETED"; col: "accepted_at" | "started_at" | "ended_at" };

/** Transisi shipment oleh driver yang ditugaskan. Hanya sah dari status asal, selain itu 409. */
async function step(shipmentId: string, st: Step, after?: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], sh: { id: string; sales_order_id: string }, userId: string) => Promise<void>) {
  const s = await needRole("DRIVER");
  assertUuid(shipmentId, "Pengiriman");
  return prisma.$transaction(async (tx) => {
    const sh = await tx.shipment.findUnique({ where: { id: shipmentId } });
    if (!sh) throw notFound("Pengiriman tidak ditemukan.");
    if (sh.driver_id !== s.driverId) throw forbidden("Pengiriman ini bukan tugas Anda.");
    const r = await tx.shipment.updateMany({ where: { id: sh.id, status: st.from }, data: { status: st.to, [st.col]: new Date() } });
    if (r.count === 0) throw conflict(`Status pengiriman harus ${st.from}.`);
    await writeAudit(tx, { entityType: "SHIPMENT", entityId: sh.id, fromStatus: st.from, toStatus: st.to, actorId: s.userId });
    if (after) await after(tx, sh, s.userId);
    return sh;
  });
}

export const accept = (shipmentId: string): Promise<Result<{ id: string }>> =>
  run(async () => ({ id: (await step(shipmentId, { from: "ASSIGNED", to: "ACCEPTED", col: "accepted_at" })).id }));
export const start = (shipmentId: string): Promise<Result<{ id: string }>> =>
  run(async () => ({ id: (await step(shipmentId, { from: "ACCEPTED", to: "STARTED", col: "started_at" })).id }));

/** Menyelesaikan pengiriman dan menerbitkan BAST dengan tanda tangan PENDING untuk Client pemilik PO. */
export const finish = (i: T.FinishInput): Promise<Result<{ id: string; bastId: string }>> =>
  run(async () => {
    const v = z.object({
      shipmentId: zid, amountReceived: z.number().min(0, "Jumlah diterima tidak boleh negatif").optional(),
      receiverName: z.string().trim().optional(),
    }).parse(i);
    let bastId = "";
    const sh = await step(v.shipmentId, { from: "STARTED", to: "COMPLETED", col: "ended_at" }, async (tx, row, userId) => {
      const so = await tx.sales_order.findUniqueOrThrow({ where: { id: row.sales_order_id }, include: { purchase_order: true } });
      const dv = await tx.delivery_order.findFirst({ where: { document: { sales_order_id: so.id, doc_type: "DO", status: "ISSUED" } } });
      if (!dv) throw conflict("DO belum terbit untuk SO ini.");
      if (v.amountReceived != null && v.amountReceived > Number(dv.quantity)) throw bad("Jumlah diterima tidak boleh melebihi jumlah dikirim.");
      const signer = await tx.app_user.findFirst({ where: { client_id: so.purchase_order.client_id, role: { code: "CLIENT" }, is_active: true }, orderBy: { name: "asc" } });
      if (!signer) throw conflict("Client pemilik PO belum punya akun penanda tangan aktif.");
      const docNumber = await nextNumber(tx, "BAST", "document.doc_number", sql`doc_type = 'BAST'`);
      const doc = await tx.document.create({
        data: {
          doc_type: "BAST", doc_number: docNumber, doc_date: new Date(), sales_order_id: so.id, status: "ISSUED", created_by: userId,
          bast: { create: { bast_date: new Date(), recipient_address: so.purchase_order.recipient_address, receiver_name: v.receiverName || so.purchase_order.recipient_name, amount_shipped: dv.quantity, amount_received: v.amountReceived ?? null, unit: dv.unit } },
          signature: { create: { signer_id: signer.id, provider: "mock", status: "PENDING" } },
        },
      });
      bastId = doc.id;
      await writeAudit(tx, { entityType: "BAST", entityId: doc.id, fromStatus: null, toStatus: "ISSUED", actorId: userId });
    });
    return { id: sh.id, bastId };
  });

/** Lokasi hanya diterima saat STARTED, dari driver yang ditugaskan. */
export const pushLocation = (i: T.LocationInput): Promise<Result<{ id: string }>> =>
  run(async () => {
    const s = await needRole("DRIVER");
    const v = z.object({
      shipmentId: zid, latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180),
      speedKmh: z.number().min(0).max(300).nullish(), recordedAt: z.string().datetime().optional(), simulated: z.boolean().optional(),
    }).parse(i);
    const sh = await prisma.shipment.findUnique({ where: { id: v.shipmentId }, select: { driver_id: true, status: true, started_at: true } });
    if (!sh || sh.driver_id !== s.driverId) throw forbidden("Pengiriman ini bukan tugas Anda.");
    if (sh.status !== "STARTED") throw conflict("Lokasi hanya diterima saat pengiriman berjalan.");
    // Waktu virtual hanya untuk simulasi dan dibatasi: tidak sebelum berangkat, tidak lebih dari 24 jam ke depan.
    let recordedAt: Date | undefined;
    if (v.simulated && v.recordedAt) {
      const at = new Date(v.recordedAt);
      if (sh.started_at && at.getTime() < sh.started_at.getTime() - 60_000) throw bad("Waktu simulasi sebelum pengiriman dimulai.");
      if (at.getTime() > Date.now() + 24 * 3600_000) throw bad("Waktu simulasi terlalu jauh ke depan.");
      recordedAt = at;
    }
    const r = await prisma.tracking_log.create({ data: { shipment_id: v.shipmentId, latitude: v.latitude, longitude: v.longitude, speed_kmh: v.speedKmh ?? null, ...(recordedAt ? { recorded_at: recordedAt } : {}) } });
    return { id: r.id };
  });

/** Posisi terakhir semua pengiriman berjalan beserta jejak 30 titik. Untuk peta Management dan Foreman. */
export const latestPositions = (): Promise<Result<T.FleetPosition[]>> =>
  run(async () => {
    const s = await needRole("MANAGEMENT", "FOREMAN", "TRANSPORTER");
    // Cakupan dari sesi server: Foreman hanya site-nya, Transportir hanya armada miliknya.
    const scope = s.role === "FOREMAN" ? sql`so.site_id = ${s.siteId}::uuid` : s.role === "TRANSPORTER" ? sql`so.transporter_id = ${s.transporterId}::uuid` : sql`TRUE`;
    const rows = await q<Omit<T.FleetPosition, "trail">>(sql`
      SELECT sh.id AS "shipmentId", so.so_number AS "soNumber", v.plate_number AS "plateNumber", dr.name AS "driverName", sh.status::text AS status,
        t.latitude::float8 AS latitude, t.longitude::float8 AS longitude, ${NM("t.speed_kmh")} AS "speedKmh", ${TS("t.recorded_at")} AS "recordedAt"
      FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id JOIN driver dr ON dr.id = sh.driver_id JOIN vehicle v ON v.id = sh.vehicle_id
      JOIN LATERAL (SELECT * FROM tracking_log WHERE shipment_id = sh.id ORDER BY recorded_at DESC LIMIT 1) t ON true
      WHERE sh.status = 'STARTED' AND ${scope} ORDER BY so.so_number`);
    if (rows.length === 0) return [];
    const trails = await q<T.TrackPoint & { shipmentId: string }>(sql`
      SELECT shipment_id AS "shipmentId", latitude::float8 AS latitude, longitude::float8 AS longitude, ${NM("speed_kmh")} AS "speedKmh", ${TS("recorded_at")} AS "recordedAt"
      FROM (SELECT *, row_number() OVER (PARTITION BY shipment_id ORDER BY recorded_at DESC) rn FROM tracking_log
            WHERE shipment_id IN (${Prisma.join(rows.map((r) => sql`${r.shipmentId}::uuid`))})) x WHERE rn <= 30 ORDER BY recorded_at`);
    return rows.map((r) => ({ ...r, trail: trails.filter((t) => t.shipmentId === r.shipmentId).map(({ shipmentId: _id, ...p }) => { void _id; return p; }) }));
  });

export const getTrail = (shipmentId: string): Promise<Result<T.TrackPoint[]>> =>
  run(async () => {
    const s = await needRole("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER", "DRIVER");
    assertUuid(shipmentId, "Pengiriman");
    const own = await q<{ id: string }>(sql`SELECT sh.id FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id
      JOIN purchase_order po ON po.id = so.po_id WHERE sh.id = ${shipmentId}::uuid AND ${soScope(s)}`);
    if (!own[0]) throw forbidden();
    return q<T.TrackPoint>(sql`SELECT latitude::float8 AS latitude, longitude::float8 AS longitude, ${NM("speed_kmh")} AS "speedKmh", ${TS("recorded_at")} AS "recordedAt"
      FROM tracking_log WHERE shipment_id = ${shipmentId}::uuid ORDER BY recorded_at`);
  });

/** Titik asal (site) dan tujuan (cabang client) untuk peta dan mode simulasi GPS. */
export const getRoute = (shipmentId: string): Promise<Result<T.RoutePoints>> =>
  run(async () => {
    const s = await needRole("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER", "DRIVER");
    assertUuid(shipmentId, "Pengiriman");
    const rows = await q<{ oLat: number | null; oLng: number | null; dLat: number | null; dLng: number | null }>(sql`
      SELECT st.latitude::float8 AS "oLat", st.longitude::float8 AS "oLng", b.latitude::float8 AS "dLat", b.longitude::float8 AS "dLng"
      FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id JOIN purchase_order po ON po.id = so.po_id
      JOIN site st ON st.id = so.site_id JOIN client_branch b ON b.id = po.client_branch_id
      WHERE sh.id = ${shipmentId}::uuid AND ${soScope(s)}`);
    const r = rows[0];
    if (!r) throw notFound("Pengiriman tidak ditemukan.");
    return {
      origin: r.oLat == null || r.oLng == null ? null : { latitude: r.oLat, longitude: r.oLng },
      destination: r.dLat == null || r.dLng == null ? null : { latitude: r.dLat, longitude: r.dLng },
    };
  });

type FleetRaw = Omit<T.FleetVehicle, "origin" | "destination" | "position" | "trail" | "progress" | "totalKm" | "remainingKm" | "etaAt"> & {
  oLat: number | null; oLng: number | null; dLat: number | null; dLng: number | null;
  pLat: number | null; pLng: number | null; pSpeed: number | null; pAt: string | null;
};

/** Semua kendaraan yang relevan untuk peta live: menunggu berangkat, berjalan, dan selesai hari ini. */
export const fleetOverview = (): Promise<Result<T.FleetVehicle[]>> =>
  run(async () => {
    const s = await needRole("MANAGEMENT", "FOREMAN", "TRANSPORTER");
    // Cakupan dari sesi server: Foreman hanya site-nya, Transportir hanya armada miliknya.
    const scope = s.role === "FOREMAN" ? sql`so.site_id = ${s.siteId}::uuid` : s.role === "TRANSPORTER" ? sql`so.transporter_id = ${s.transporterId}::uuid` : sql`TRUE`;
    const rows = await q<FleetRaw>(sql`
      SELECT sh.id AS "shipmentId", so.so_number AS "soNumber", sh.status::text AS status, v.plate_number AS "plateNumber", v.vehicle_type AS "vehicleType",
        dr.name AS "driverName", dr.phone AS "driverPhone", tr.name AS "transporterName", c.name AS "clientName",
        x.name AS "skuName", x.qty AS quantity, x.unit, st.name AS "siteName",
        st.latitude::float8 AS "oLat", st.longitude::float8 AS "oLng",
        b.name AS "destinationName", po.recipient_address AS "destinationAddress", b.latitude::float8 AS "dLat", b.longitude::float8 AS "dLng",
        ${TS("sh.started_at")} AS "startedAt", ${TS("sh.ended_at")} AS "endedAt",
        t.latitude::float8 AS "pLat", t.longitude::float8 AS "pLng", ${NM("t.speed_kmh")} AS "pSpeed", ${TS("t.recorded_at")} AS "pAt"
      FROM shipment sh JOIN sales_order so ON so.id = sh.sales_order_id JOIN purchase_order po ON po.id = so.po_id
      JOIN client c ON c.id = po.client_id JOIN client_branch b ON b.id = po.client_branch_id JOIN site st ON st.id = so.site_id
      JOIN transporter tr ON tr.id = so.transporter_id JOIN driver dr ON dr.id = sh.driver_id JOIN vehicle v ON v.id = sh.vehicle_id
      JOIN LATERAL (SELECT min(k.name) AS name, ${NM("sum(si.quantity)")} AS qty, min(si.unit) AS unit
        FROM so_item si JOIN po_item pi ON pi.id = si.po_item_id JOIN sku k ON k.id = pi.sku_id WHERE si.sales_order_id = so.id) x ON true
      LEFT JOIN LATERAL (SELECT * FROM tracking_log WHERE shipment_id = sh.id ORDER BY recorded_at DESC LIMIT 1) t ON true
      WHERE ${scope} AND (sh.status IN ('ASSIGNED', 'ACCEPTED', 'STARTED')
        OR (sh.status = 'COMPLETED' AND sh.ended_at >= (now() AT TIME ZONE 'Asia/Jakarta')::date AT TIME ZONE 'Asia/Jakarta'))
      ORDER BY (sh.status = 'STARTED') DESC, v.plate_number`);
    const running = rows.filter((r) => r.status === "STARTED").map((r) => r.shipmentId);
    const trails = running.length === 0 ? [] : await q<T.TrackPoint & { shipmentId: string }>(sql`
      SELECT shipment_id AS "shipmentId", latitude::float8 AS latitude, longitude::float8 AS longitude, ${NM("speed_kmh")} AS "speedKmh", ${TS("recorded_at")} AS "recordedAt"
      FROM (SELECT *, row_number() OVER (PARTITION BY shipment_id ORDER BY recorded_at DESC) rn FROM tracking_log
            WHERE shipment_id IN (${Prisma.join(running.map((id) => sql`${id}::uuid`))})) x WHERE rn <= 30 ORDER BY recorded_at`);
    const ids = rows.map((r) => r.shipmentId);
    const [audits, basts] = ids.length === 0 ? [[], []] : await Promise.all([
      q<{ id: string; status: T.ShipmentStatus; at: string }>(sql`
        SELECT entity_id AS id, to_status AS status, ${TS("created_at")} AS at FROM audit_log
        WHERE entity_type = 'SHIPMENT' AND entity_id IN (${Prisma.join(ids.map((id) => sql`${id}::uuid`))}) ORDER BY created_at`),
      q<{ shipmentId: string; number: string; signed: boolean }>(sql`
        SELECT sh.id AS "shipmentId", d.doc_number AS number,
          EXISTS (SELECT 1 FROM signature g WHERE g.document_id = d.id AND g.status = 'SIGNED') AS signed
        FROM shipment sh JOIN document d ON d.sales_order_id = sh.sales_order_id AND d.doc_type = 'BAST' AND d.status <> 'CANCELLED'
        WHERE sh.id IN (${Prisma.join(ids.map((id) => sql`${id}::uuid`))})`),
    ]);
    return rows.map((r): T.FleetVehicle => {
      const origin = r.oLat == null || r.oLng == null ? null : { latitude: r.oLat, longitude: r.oLng };
      const destination = r.dLat == null || r.dLng == null ? null : { latitude: r.dLat, longitude: r.dLng };
      const position = r.pLat == null || r.pLng == null || !r.pAt ? null : { latitude: r.pLat, longitude: r.pLng, speedKmh: r.pSpeed, recordedAt: r.pAt };
      const totalKm = origin && destination ? distanceKm(origin, destination) : null;
      const here = position ?? (r.status === "COMPLETED" ? destination : origin);
      const remainingKm = r.status === "COMPLETED" ? 0 : here && destination ? distanceKm(here, destination) : null;
      const progress = r.status === "COMPLETED" ? 100 : totalKm && remainingKm != null ? Math.max(0, Math.min(100, Math.round((1 - remainingKm / totalKm) * 100))) : 0;
      const speed = position?.speedKmh && position.speedKmh > 5 ? position.speedKmh : 40;
      // ETA dihitung dari waktu titik terakhir, bukan jam sekarang, supaya konsisten juga untuk simulasi.
      const anchor = position ? new Date(position.recordedAt).getTime() : Date.now();
      const etaAt = r.status === "STARTED" && remainingKm != null ? new Date(anchor + (remainingKm / speed) * 3600_000).toISOString() : null;
      const { oLat: _a, oLng: _b, dLat: _c, dLng: _d, pLat: _e, pLng: _f, pSpeed: _g, pAt: _h, ...rest } = r;
      void [_a, _b, _c, _d, _e, _f, _g, _h];
      return { ...rest, origin, destination, position, trail: trails.filter((p) => p.shipmentId === r.shipmentId).map(({ shipmentId: _i, ...p }) => { void _i; return p; }), progress, totalKm, remainingKm, etaAt,
        steps: audits.filter((a) => a.id === r.shipmentId).map((a) => ({ status: a.status, at: a.at })),
        bast: basts.find((b) => b.shipmentId === r.shipmentId) ? { number: basts.find((b) => b.shipmentId === r.shipmentId)!.number, signed: basts.find((b) => b.shipmentId === r.shipmentId)!.signed } : null };
    });
  });

/** Capaian singkat driver yang sedang login. Driver dicari dari sesi server, bukan dari parameter. */
export const driverSummary = (): Promise<Result<T.DriverSummary>> =>
  run(async () => {
    const s = await needRole("DRIVER");
    const rows = await q<{ d: string; n: number; liters: number }>(sql`
      SELECT to_char((sh.ended_at AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS d, count(*)::int AS n,
        COALESCE(sum((SELECT sum(si.quantity) FROM so_item si WHERE si.sales_order_id = sh.sales_order_id)), 0)::float8 AS liters
      FROM shipment sh JOIN driver dr ON dr.id = sh.driver_id
      WHERE dr.user_id = ${s.userId}::uuid AND sh.status = 'COMPLETED' AND sh.ended_at IS NOT NULL GROUP BY 1`);
    const t = await q<{ today: string }>(sql`SELECT to_char((now() AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS today`);
    const act = await q<{ k: string; n: number }>(sql`
      SELECT sh.status::text AS k, count(*)::int AS n FROM shipment sh JOIN driver dr ON dr.id = sh.driver_id
      WHERE dr.user_id = ${s.userId}::uuid AND sh.status <> 'COMPLETED' GROUP BY 1`);
    const cl = await q<{ n: number }>(sql`
      SELECT count(DISTINCT po.client_id)::int AS n FROM shipment sh JOIN driver dr ON dr.id = sh.driver_id
      JOIN sales_order so ON so.id = sh.sales_order_id JOIN purchase_order po ON po.id = so.po_id
      WHERE dr.user_id = ${s.userId}::uuid AND sh.status = 'COMPLETED'`);
    const at = (k: string) => act.find((x) => x.k === k)?.n ?? 0;
    const today = t[0].today;
    const day = (d: string, n: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);
    const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
    const monday = day(today, -dow);
    const count = new Map(rows.map((r) => [r.d, r.n]));
    return {
      today: count.get(today) ?? 0,
      month: rows.filter((r) => r.d.slice(0, 7) === today.slice(0, 7)).reduce((a, r) => a + r.n, 0),
      total: rows.reduce((a, r) => a + r.n, 0),
      litersMonth: rows.filter((r) => r.d.slice(0, 7) === today.slice(0, 7)).reduce((a, r) => a + r.liters, 0),
      litersTotal: rows.reduce((a, r) => a + r.liters, 0),
      clients: cl[0]?.n ?? 0,
      active: { assigned: at("ASSIGNED"), accepted: at("ACCEPTED"), started: at("STARTED") },
      week: Array.from({ length: 7 }, (_, i) => { const date = day(monday, i); return { date, count: count.get(date) ?? 0, today: date === today }; }),
    };
  });
