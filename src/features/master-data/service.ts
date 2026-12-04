import { z } from "zod";
import { zid } from "@/lib/zod-ids";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { bad, conflict, notFound, run, type Result } from "@/lib/result";
import { DT, NM, q, sql, needRole } from "@/lib/sql";
import type * as T from "./types";

const ALL = ["CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER"] as const;
const mgmt = () => needRole("MANAGEMENT");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD");
const optStr = z.string().trim().nullish().transform((v) => (v ? v : null));
const optNum = z.number().nullish().transform((v) => v ?? null);
const id = zid.optional();

/** Membungkus penulisan: pelanggaran unik atau FK menjadi 409 berbahasa Indonesia. */
async function write<R>(fn: () => Promise<R>): Promise<R> {
  try {
    return await fn();
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P2002") throw conflict("Data dengan nilai yang sama sudah ada.");
    if (code === "P2003") throw conflict("Data masih dipakai oleh data lain atau referensi tidak ditemukan.");
    if (code === "P2025") throw notFound();
    throw e;
  }
}

// ---------- Baca ----------
export const listRegions = (): Promise<Result<T.RegionRow[]>> =>
  run(async () => { await needRole(...ALL); return q<T.RegionRow>(sql`SELECT id, name FROM region ORDER BY name`); });

export const listClients = (): Promise<Result<T.ClientRow[]>> =>
  run(async () => {
    const s = await needRole(...ALL);
    return q<T.ClientRow>(sql`SELECT id, name FROM client WHERE (${s.role} <> 'CLIENT' OR id = ${s.clientId}::uuid) ORDER BY name`);
  });

export const listClientBranches = (clientId?: string): Promise<Result<T.ClientBranchRow[]>> =>
  run(async () => {
    const s = await needRole(...ALL);
    const cid = s.role === "CLIENT" ? s.clientId : (clientId ?? null);
    return q<T.ClientBranchRow>(sql`
      SELECT b.id, b.client_id AS "clientId", c.name AS "clientName", b.region_id AS "regionId", r.name AS "regionName",
             b.name, b.business_model AS "businessModel", b.address, b.email, b.phone,
             ${NM("b.latitude")} AS latitude, ${NM("b.longitude")} AS longitude
      FROM client_branch b JOIN client c ON c.id = b.client_id JOIN region r ON r.id = b.region_id
      WHERE (${cid}::uuid IS NULL OR b.client_id = ${cid}::uuid) ORDER BY c.name, b.name`);
  });

export const listSites = (): Promise<Result<T.SiteRow[]>> =>
  run(async () => {
    await needRole(...ALL);
    return q<T.SiteRow>(sql`
      SELECT s.id, s.region_id AS "regionId", r.name AS "regionName", s.code, s.name, s.site_type::text AS "siteType",
             s.address, ${NM("s.latitude")} AS latitude, ${NM("s.longitude")} AS longitude
      FROM site s JOIN region r ON r.id = s.region_id ORDER BY s.name`);
  });

export const listSku = (): Promise<Result<T.SkuWithPrice[]>> =>
  run(async () => {
    await needRole(...ALL);
    return q<T.SkuWithPrice>(sql`
      SELECT k.id, k.code, k.name, k.category::text AS category, k.unit,
        (SELECT ${NM("p.price")} FROM price p WHERE p.sku_id = k.id AND p.valid_from <= CURRENT_DATE
           AND (p.valid_until IS NULL OR p.valid_until >= CURRENT_DATE) ORDER BY p.valid_from DESC LIMIT 1) AS "currentPrice"
      FROM sku k ORDER BY k.name`);
  });

export const listPrices = (skuId?: string): Promise<Result<T.PriceRow[]>> =>
  run(async () => {
    await needRole(...ALL);
    return q<T.PriceRow>(sql`
      SELECT p.id, p.sku_id AS "skuId", k.code AS "skuCode", k.name AS "skuName", ${NM("p.price")} AS price,
             ${DT("p.valid_from")} AS "validFrom", ${DT("p.valid_until")} AS "validUntil"
      FROM price p JOIN sku k ON k.id = p.sku_id
      WHERE (${skuId ?? null}::uuid IS NULL OR p.sku_id = ${skuId ?? null}::uuid) ORDER BY k.name, p.valid_from DESC`);
  });

export const listOatPrices = (): Promise<Result<T.OatPriceRow[]>> =>
  run(async () => {
    const s = await needRole("MANAGEMENT", "FOREMAN", "TRANSPORTER");
    return q<T.OatPriceRow>(sql`
      SELECT o.id, o.site_id AS "siteId", st.name AS "siteName", o.sku_id AS "skuId", k.name AS "skuName",
             o.transporter_id AS "transporterId", t.name AS "transporterName", ${NM("o.price")} AS price,
             ${DT("o.valid_from")} AS "validFrom", ${DT("o.valid_until")} AS "validUntil"
      FROM oat_price o JOIN site st ON st.id = o.site_id JOIN sku k ON k.id = o.sku_id JOIN transporter t ON t.id = o.transporter_id
      WHERE (${s.role} <> 'TRANSPORTER' OR o.transporter_id = ${s.transporterId}::uuid)
      ORDER BY st.name, k.name, t.name, o.valid_from DESC`);
  });

export const listTransporters = (): Promise<Result<T.TransporterRow[]>> =>
  run(async () => {
    const s = await needRole("MANAGEMENT", "FOREMAN", "TRANSPORTER");
    return q<T.TransporterRow>(sql`
      SELECT id, name, address, email, phone FROM transporter
      WHERE (${s.role} <> 'TRANSPORTER' OR id = ${s.transporterId}::uuid) ORDER BY name`);
  });

export const listVehicles = (transporterId?: string): Promise<Result<T.VehicleRow[]>> =>
  run(async () => {
    const s = await needRole("MANAGEMENT", "FOREMAN", "TRANSPORTER");
    const tid = s.role === "TRANSPORTER" ? s.transporterId : (transporterId ?? null);
    return q<T.VehicleRow>(sql`
      SELECT v.id, v.transporter_id AS "transporterId", t.name AS "transporterName", v.plate_number AS "plateNumber",
             v.vehicle_type AS "vehicleType", ${NM("v.capacity_liter")} AS "capacityLiter"
      FROM vehicle v JOIN transporter t ON t.id = v.transporter_id
      WHERE (${tid}::uuid IS NULL OR v.transporter_id = ${tid}::uuid) ORDER BY t.name, v.plate_number`);
  });

export const listDrivers = (transporterId?: string): Promise<Result<T.DriverRow[]>> =>
  run(async () => {
    const s = await needRole("MANAGEMENT", "FOREMAN", "TRANSPORTER");
    const tid = s.role === "TRANSPORTER" ? s.transporterId : (transporterId ?? null);
    return q<T.DriverRow>(sql`
      SELECT d.id, d.transporter_id AS "transporterId", t.name AS "transporterName", d.user_id AS "userId", d.name, d.phone
      FROM driver d JOIN transporter t ON t.id = d.transporter_id
      WHERE (${tid}::uuid IS NULL OR d.transporter_id = ${tid}::uuid) ORDER BY t.name, d.name`);
  });

export const listUsers = (): Promise<Result<T.UserRow[]>> =>
  run(async () => {
    await mgmt();
    return q<T.UserRow>(sql`
      SELECT u.id, u.name, u.username, r.code AS "roleCode", r.name AS "roleName", u.client_id AS "clientId",
             u.site_id AS "siteId", u.transporter_id AS "transporterId", u.is_active AS "isActive"
      FROM app_user u JOIN role r ON r.id = u.role_id ORDER BY r.code, u.name`);
  });

// ---------- Tulis (Management) ----------
export const upsertRegion = (i: T.RegionInput): Promise<Result<T.RegionRow>> =>
  run(async () => {
    await mgmt();
    const v = z.object({ id, name: z.string().trim().min(1, "Nama wilayah wajib diisi") }).parse(i);
    const r = await write(() => v.id
      ? prisma.region.update({ where: { id: v.id }, data: { name: v.name } })
      : prisma.region.create({ data: { name: v.name } }));
    return { id: r.id, name: r.name };
  });

export const upsertClient = (i: T.ClientInput): Promise<Result<T.ClientRow>> =>
  run(async () => {
    await mgmt();
    const v = z.object({ id, name: z.string().trim().min(1, "Nama client wajib diisi") }).parse(i);
    const r = await write(() => v.id
      ? prisma.client.update({ where: { id: v.id }, data: { name: v.name } })
      : prisma.client.create({ data: { name: v.name } }));
    return { id: r.id, name: r.name };
  });

export const upsertClientBranch = (i: T.ClientBranchInput): Promise<Result<{ id: string }>> =>
  run(async () => {
    await mgmt();
    const v = z.object({
      id, clientId: zid, regionId: zid, name: z.string().trim().min(1, "Nama cabang wajib diisi"),
      businessModel: optStr, address: optStr, email: optStr, phone: optStr, latitude: optNum, longitude: optNum,
    }).parse(i);
    const data = {
      client_id: v.clientId, region_id: v.regionId, name: v.name, business_model: v.businessModel, address: v.address,
      email: v.email, phone: v.phone, latitude: v.latitude, longitude: v.longitude,
    };
    const r = await write(() => v.id ? prisma.client_branch.update({ where: { id: v.id }, data }) : prisma.client_branch.create({ data }));
    return { id: r.id };
  });

export const upsertSite = (i: T.SiteInput): Promise<Result<{ id: string }>> =>
  run(async () => {
    await mgmt();
    const v = z.object({
      id, regionId: zid, code: z.string().trim().min(1, "Kode site wajib diisi"), name: z.string().trim().min(1, "Nama site wajib diisi"),
      siteType: z.enum(["DEPOT", "TERMINAL", "AIRPORT_DEPOT"]), address: optStr, latitude: optNum, longitude: optNum,
    }).parse(i);
    const data = { region_id: v.regionId, code: v.code, name: v.name, site_type: v.siteType, address: v.address, latitude: v.latitude, longitude: v.longitude };
    const r = await write(() => v.id ? prisma.site.update({ where: { id: v.id }, data }) : prisma.site.create({ data }));
    return { id: r.id };
  });

const skuSchema = z.object({
  id, code: z.string().trim().min(1, "Kode SKU wajib diisi").max(40), name: z.string().trim().min(1, "Nama SKU wajib diisi"),
  category: z.enum(["BBM", "AVTUR", "PELUMAS"]), unit: z.string().trim().min(1, "Satuan wajib diisi"),
});
const skuRow = (r: { id: string; code: string; name: string; category: string; unit: string }): T.SkuRow =>
  ({ id: r.id, code: r.code, name: r.name, category: r.category as T.ProductCategory, unit: r.unit });

export const createSku = (i: T.SkuInput): Promise<Result<T.SkuRow>> =>
  run(async () => {
    await mgmt();
    const v = skuSchema.parse(i);
    return skuRow(await write(() => prisma.sku.create({ data: { code: v.code.toUpperCase(), name: v.name, category: v.category, unit: v.unit } })));
  });

export const updateSku = (i: T.SkuInput & { id: string }): Promise<Result<T.SkuRow>> =>
  run(async () => {
    await mgmt();
    const v = skuSchema.extend({ id: zid }).parse(i);
    return skuRow(await write(() => prisma.sku.update({ where: { id: v.id }, data: { code: v.code.toUpperCase(), name: v.name, category: v.category, unit: v.unit } })));
  });

export const deleteSku = (skuId: string): Promise<Result<{ id: string }>> =>
  run(async () => {
    await mgmt();
    zid.parse(skuId);
    const used = await q<{ n: number }>(sql`
      SELECT (SELECT count(*) FROM po_item WHERE sku_id = ${skuId}::uuid)::int
           + (SELECT count(*) FROM stock_balance WHERE sku_id = ${skuId}::uuid)::int AS n`);
    if (used[0].n > 0) throw conflict("SKU sudah dipakai pesanan atau stok dan tidak dapat dihapus.");
    await write(() => prisma.$transaction([
      prisma.price.deleteMany({ where: { sku_id: skuId } }),
      prisma.oat_price.deleteMany({ where: { sku_id: skuId } }),
      prisma.sku.delete({ where: { id: skuId } }),
    ]));
    return { id: skuId };
  });

export const upsertPrice = (i: T.PriceInput): Promise<Result<{ id: string }>> =>
  run(async () => {
    await mgmt();
    const v = z.object({ id, skuId: zid, price: z.number().min(0, "Harga tidak boleh negatif"), validFrom: date, validUntil: date.nullish() }).parse(i);
    if (v.validUntil && v.validUntil < v.validFrom) throw bad("Tanggal berakhir tidak boleh sebelum tanggal mulai.");
    const data = { sku_id: v.skuId, price: v.price, valid_from: new Date(v.validFrom), valid_until: v.validUntil ? new Date(v.validUntil) : null };
    const r = await write(() => v.id ? prisma.price.update({ where: { id: v.id }, data }) : prisma.price.create({ data }));
    return { id: r.id };
  });

export const upsertOatPrice = (i: T.OatPriceInput): Promise<Result<{ id: string }>> =>
  run(async () => {
    await mgmt();
    const v = z.object({
      id, siteId: zid, skuId: zid, transporterId: zid,
      price: z.number().min(0, "Tarif tidak boleh negatif"), validFrom: date, validUntil: date.nullish(),
    }).parse(i);
    if (v.validUntil && v.validUntil < v.validFrom) throw bad("Tanggal berakhir tidak boleh sebelum tanggal mulai.");
    const data = {
      site_id: v.siteId, sku_id: v.skuId, transporter_id: v.transporterId, price: v.price,
      valid_from: new Date(v.validFrom), valid_until: v.validUntil ? new Date(v.validUntil) : null,
    };
    const r = await write(() => v.id ? prisma.oat_price.update({ where: { id: v.id }, data }) : prisma.oat_price.create({ data }));
    return { id: r.id };
  });

type DeletableKind = "price" | "oat_price" | "site" | "region" | "transporter" | "vehicle" | "driver" | "app_user";
const deleteById = (what: DeletableKind) => (rowId: string): Promise<Result<{ id: string }>> =>
  run(async () => {
    const session = await mgmt();
    zid.parse(rowId);
    const where = { id: rowId };
    if (what === "app_user" && session.userId === rowId) throw conflict("Akun yang sedang dipakai tidak dapat dihapus.");
    await write(async () => {
      if (what === "price") await prisma.price.delete({ where });
      else if (what === "oat_price") await prisma.oat_price.delete({ where });
      else if (what === "site") await prisma.site.delete({ where });
      else if (what === "region") await prisma.region.delete({ where });
      else if (what === "transporter") await prisma.transporter.delete({ where });
      else if (what === "vehicle") await prisma.vehicle.delete({ where });
      else if (what === "driver") await prisma.driver.delete({ where });
      else await prisma.app_user.delete({ where });
    });
    return { id: rowId };
  });
export const deletePrice = deleteById("price");
export const deleteOatPrice = deleteById("oat_price");
export const deleteSite = deleteById("site");
export const deleteRegion = deleteById("region");
export const deleteTransporter = deleteById("transporter");
export const deleteVehicle = deleteById("vehicle");
export const deleteDriver = deleteById("driver");
export const deleteUser = deleteById("app_user");

export const upsertTransporter = (i: T.TransporterInput): Promise<Result<{ id: string }>> =>
  run(async () => {
    await mgmt();
    const v = z.object({ id, name: z.string().trim().min(1, "Nama transportir wajib diisi"), address: optStr, email: optStr, phone: optStr }).parse(i);
    const data = { name: v.name, address: v.address, email: v.email, phone: v.phone };
    const r = await write(() => v.id ? prisma.transporter.update({ where: { id: v.id }, data }) : prisma.transporter.create({ data }));
    return { id: r.id };
  });

export const upsertVehicle = (i: T.VehicleInput): Promise<Result<{ id: string }>> =>
  run(async () => {
    await mgmt();
    const v = z.object({
      id, transporterId: zid, plateNumber: z.string().trim().min(1, "Nomor polisi wajib diisi"),
      vehicleType: optStr, capacityLiter: z.number().positive("Kapasitas harus lebih dari 0").nullish().transform((x) => x ?? null),
    }).parse(i);
    const data = { transporter_id: v.transporterId, plate_number: v.plateNumber, vehicle_type: v.vehicleType, capacity_liter: v.capacityLiter };
    const r = await write(() => v.id ? prisma.vehicle.update({ where: { id: v.id }, data }) : prisma.vehicle.create({ data }));
    return { id: r.id };
  });

export const upsertDriver = (i: T.DriverInput): Promise<Result<{ id: string }>> =>
  run(async () => {
    await mgmt();
    const v = z.object({
      id, transporterId: zid, userId: zid.nullish().transform((x) => x ?? null),
      name: z.string().trim().min(1, "Nama driver wajib diisi"), phone: optStr,
    }).parse(i);
    const data = { transporter_id: v.transporterId, user_id: v.userId, name: v.name, phone: v.phone };
    const r = await write(() => v.id ? prisma.driver.update({ where: { id: v.id }, data }) : prisma.driver.create({ data }));
    return { id: r.id };
  });

export const upsertUser = (i: T.UserInput): Promise<Result<{ id: string }>> =>
  run(async () => {
    await mgmt();
    const v = z.object({
      id, name: z.string().trim().min(1, "Nama wajib diisi"), username: z.string().trim().toLowerCase().min(3, "Username minimal 3 karakter"),
      roleCode: z.enum(["CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER", "DRIVER"]), password: z.string().min(6, "Password minimal 6 karakter").optional(),
      clientId: zid.nullish().transform((x) => x ?? null), siteId: zid.nullish().transform((x) => x ?? null),
      transporterId: zid.nullish().transform((x) => x ?? null), isActive: z.boolean().optional(),
    }).parse(i);
    const role = await prisma.role.findUnique({ where: { code: v.roleCode } });
    if (!role) throw bad("Peran tidak dikenal.");
    if (v.roleCode === "CLIENT" && !v.clientId) throw bad("Akun Client wajib memilih client.");
    if (v.roleCode === "FOREMAN" && !v.siteId) throw bad("Akun Foreman wajib memilih site.");
    if (v.roleCode === "TRANSPORTER" && !v.transporterId) throw bad("Akun Transportir wajib memilih transportir.");
    if (!v.id && !v.password) throw bad("Password wajib diisi untuk pengguna baru.");
    const data = {
      role_id: role.id, name: v.name, username: v.username, client_id: v.clientId, site_id: v.siteId,
      transporter_id: v.transporterId, is_active: v.isActive ?? true,
      ...(v.password ? { password_hash: await bcrypt.hash(v.password, 10) } : {}),
    };
    const r = await write(() => v.id
      ? prisma.app_user.update({ where: { id: v.id }, data })
      : prisma.app_user.create({ data: { ...data, password_hash: data.password_hash as string } }));
    return { id: r.id };
  });

