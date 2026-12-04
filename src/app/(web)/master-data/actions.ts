"use server";
import { revalidatePath } from "next/cache";
import { toAction, type ActionResult } from "@/app/_fe/result";
import * as md from "@/features/master-data";
import type { ProductCategory, SiteType } from "@/features/master-data/types";

type V = Record<string, string>;
const num = (s: string | undefined) => (s && s.trim() !== "" ? Number(s) : null);
const txt = (s: string | undefined) => (s && s.trim() !== "" ? s.trim() : null);
const done = (r: Parameters<typeof toAction>[0]): ActionResult => {
  revalidatePath("/master-data");
  revalidatePath("/pesanan/baru");
  return toAction(r, "Tersimpan");
};

export async function saveSku(v: V): Promise<ActionResult> {
  const input = { code: v.code ?? "", name: v.name ?? "", category: (v.category || "BBM") as ProductCategory, unit: v.unit || "L" };
  return done(v.id ? await md.updateSku({ ...input, id: v.id }) : await md.createSku(input));
}
export async function removeSku(id: string): Promise<ActionResult> { return done(await md.deleteSku(id)); }
export async function savePrice(v: V): Promise<ActionResult> {
  return done(await md.upsertPrice({ id: v.id || undefined, skuId: v.skuId, price: Number(v.price), validFrom: v.validFrom, validUntil: txt(v.validUntil) }));
}
export async function saveOat(v: V): Promise<ActionResult> {
  return done(await md.upsertOatPrice({ id: v.id || undefined, siteId: v.siteId, skuId: v.skuId, transporterId: v.transporterId, price: Number(v.price), validFrom: v.validFrom, validUntil: txt(v.validUntil) }));
}
export async function removePrice(id: string): Promise<ActionResult> { return done(await md.deletePrice(id)); }
export async function removeOat(id: string): Promise<ActionResult> { return done(await md.deleteOatPrice(id)); }
export async function removeSite(id: string): Promise<ActionResult> { return done(await md.deleteSite(id)); }
export async function saveRegion(v: V): Promise<ActionResult> { return done(await md.upsertRegion({ id: v.id || undefined, name: v.name ?? "" })); }
export async function removeRegion(id: string): Promise<ActionResult> { return done(await md.deleteRegion(id)); }
export async function saveSite(v: V): Promise<ActionResult> {
  return done(await md.upsertSite({ id: v.id || undefined, regionId: v.regionId, code: v.code, name: v.name, siteType: (v.siteType || "DEPOT") as SiteType, address: txt(v.address), latitude: num(v.latitude), longitude: num(v.longitude) }));
}
export async function saveTransporter(v: V): Promise<ActionResult> {
  return done(await md.upsertTransporter({ id: v.id || undefined, name: v.name, address: txt(v.address), email: txt(v.email), phone: txt(v.phone) }));
}
export async function saveVehicle(v: V): Promise<ActionResult> {
  return done(await md.upsertVehicle({ id: v.id || undefined, transporterId: v.transporterId, plateNumber: v.plateNumber, vehicleType: txt(v.vehicleType), capacityLiter: num(v.capacityLiter) }));
}
export async function saveDriver(v: V): Promise<ActionResult> {
  return done(await md.upsertDriver({ id: v.id || undefined, transporterId: v.transporterId, name: v.name, phone: txt(v.phone), userId: txt(v.userId) }));
}
export async function saveUser(v: V): Promise<ActionResult> {
  return done(await md.upsertUser({ id: v.id || undefined, name: v.name, username: v.username, roleCode: v.roleCode, password: txt(v.password) ?? undefined, clientId: txt(v.clientId), siteId: txt(v.siteId), transporterId: txt(v.transporterId), isActive: v.isActive !== "false" }));
}
export async function removeTransporter(id: string): Promise<ActionResult> { return done(await md.deleteTransporter(id)); }
export async function removeVehicle(id: string): Promise<ActionResult> { return done(await md.deleteVehicle(id)); }
export async function removeDriver(id: string): Promise<ActionResult> { return done(await md.deleteDriver(id)); }
export async function removeUser(id: string): Promise<ActionResult> { return done(await md.deleteUser(id)); }
