import type { ReactNode } from "react";
import type { ActionResult } from "@/app/_fe/result";
import type { Field } from "@/components/forms/form-fields";
import { formatRupiah } from "@/lib/format";
import * as md from "@/features/master-data";
import type { Result } from "@/lib/result";
import {
  removeDriver, removeOat, removePrice, removeRegion, removeSite, removeSku, removeTransporter, removeUser, removeVehicle,
  saveDriver, saveOat, savePrice, saveRegion, saveSite, saveSku, saveTransporter, saveUser, saveVehicle,
} from "./actions";
import {
  driverFields, oatFields, priceFields, REGION_FIELDS, siteFields, SKU_FIELDS, transporterFields, userFields, vehicleFields, type Opt,
} from "./fields";
import { DriverTable, OatTable, PriceTable, RegionTable, SiteTable, SkuTable, TransporterTable, UserTable, VehicleTable } from "./tables";

type Values = Record<string, string>;
type Save = (v: Values) => Promise<ActionResult>;

/** Opsi untuk dropdown pada formulir. Dimuat sekali per halaman. */
export type Ctx = { skus: Opt[]; sites: Opt[]; transporters: Opt[]; regions: Opt[]; users: Opt[]; clients: Opt[] };

export type Entity = {
  slug: string;
  label: string;
  plural: string;
  /** Baris + ctx untuk daftar. */
  list: (ctx: Ctx) => Promise<Result<unknown[]>>;
  table: (rows: never[], ctx: Ctx) => ReactNode;
  fields: (ctx: Ctx) => Field[];
  defaults: Values;
  toValues: (row: never) => Values;
  title: (row: never) => string;
  save: Save;
  remove: (id: string) => Promise<ActionResult>;
  removeText: (row: never) => string;
};

const s = (v: unknown) => (v == null ? "" : String(v));
const d10 = (v: unknown) => s(v).slice(0, 10);

// Pembungkus agar tiap entri bertipe kuat tanpa mengorbankan registry yang heterogen.
function entity<R extends { id: string }>(e: {
  slug: string; label: string; plural: string;
  list: (ctx: Ctx) => Promise<Result<R[]>>;
  table: (rows: R[], ctx: Ctx) => ReactNode;
  fields: (ctx: Ctx) => Field[];
  defaults?: Values;
  toValues: (r: R) => Values;
  title: (r: R) => string;
  save: Save;
  remove: (id: string) => Promise<ActionResult>;
  removeText: (r: R) => string;
}): Entity {
  return { defaults: {}, ...e } as unknown as Entity;
}

export const ENTITIES: Entity[] = [
  entity<md.SkuWithPrice>({
    slug: "sku", label: "SKU", plural: "SKU",
    list: () => md.listSku(), table: (rows) => <SkuTable rows={rows} />,
    fields: () => SKU_FIELDS, defaults: { category: "BBM", unit: "L" },
    toValues: (r) => ({ id: r.id, code: r.code, name: r.name, category: r.category, unit: r.unit }),
    title: (r) => `${r.code} ${r.name}`,
    save: saveSku, remove: removeSku, removeText: (r) => `SKU ${r.code}`,
  }),
  entity<md.PriceRow>({
    slug: "harga", label: "harga", plural: "Harga",
    list: () => md.listPrices(), table: (rows) => <PriceTable rows={rows} />,
    fields: (c) => priceFields(c.skus),
    toValues: (r) => ({ id: r.id, skuId: r.skuId, price: s(r.price), validFrom: d10(r.validFrom), validUntil: d10(r.validUntil) }),
    title: (r) => `${r.skuCode} ${formatRupiah(r.price)}`,
    save: savePrice, remove: removePrice, removeText: (r) => `Harga ${r.skuCode}`,
  }),
  entity<md.OatPriceRow>({
    slug: "harga-oat", label: "harga OAT", plural: "Harga OAT",
    list: () => md.listOatPrices(), table: (rows) => <OatTable rows={rows} />,
    fields: (c) => oatFields(c.skus, c.sites, c.transporters),
    toValues: (r) => ({ id: r.id, siteId: r.siteId, skuId: r.skuId, transporterId: r.transporterId, price: s(r.price), validFrom: d10(r.validFrom), validUntil: d10(r.validUntil) }),
    title: (r) => `${r.transporterName}, ${r.siteName}`,
    save: saveOat, remove: removeOat, removeText: (r) => `Harga OAT ${r.transporterName} ${r.siteName}`,
  }),
  entity<md.SiteRow>({
    slug: "site", label: "site", plural: "Site",
    list: () => md.listSites(), table: (rows, c) => <SiteTable rows={rows} regions={c.regions} />,
    fields: (c) => siteFields(c.regions), defaults: { siteType: "DEPOT" },
    toValues: (r) => ({ id: r.id, code: r.code, name: r.name, regionId: r.regionId, siteType: r.siteType, address: s(r.address), latitude: s(r.latitude), longitude: s(r.longitude) }),
    title: (r) => `${r.code} ${r.name}`,
    save: saveSite, remove: removeSite, removeText: (r) => `Site ${r.code}`,
  }),
  entity<md.RegionRow>({
    slug: "wilayah", label: "wilayah", plural: "Wilayah",
    list: () => md.listRegions(), table: (rows) => <RegionTable rows={rows} />,
    fields: () => REGION_FIELDS,
    toValues: (r) => ({ id: r.id, name: r.name }),
    title: (r) => r.name,
    save: saveRegion, remove: removeRegion, removeText: (r) => `Wilayah ${r.name}`,
  }),
  entity<md.TransporterRow>({
    slug: "transportir", label: "transportir", plural: "Transportir",
    list: () => md.listTransporters(), table: (rows) => <TransporterTable rows={rows} />,
    fields: () => transporterFields(),
    toValues: (r) => ({ id: r.id, name: r.name, phone: s(r.phone), email: s(r.email), address: s(r.address) }),
    title: (r) => r.name,
    save: saveTransporter, remove: removeTransporter, removeText: (r) => `Transportir ${r.name}`,
  }),
  entity<md.VehicleRow>({
    slug: "kendaraan", label: "kendaraan", plural: "Kendaraan",
    list: () => md.listVehicles(), table: (rows) => <VehicleTable rows={rows} />,
    fields: (c) => vehicleFields(c.transporters),
    toValues: (r) => ({ id: r.id, transporterId: r.transporterId, plateNumber: r.plateNumber, vehicleType: s(r.vehicleType), capacityLiter: s(r.capacityLiter) }),
    title: (r) => r.plateNumber,
    save: saveVehicle, remove: removeVehicle, removeText: (r) => `Kendaraan ${r.plateNumber}`,
  }),
  entity<md.DriverRow>({
    slug: "driver", label: "driver", plural: "Driver",
    list: () => md.listDrivers(), table: (rows) => <DriverTable rows={rows} />,
    fields: (c) => driverFields(c.transporters, c.users),
    toValues: (r) => ({ id: r.id, transporterId: r.transporterId, name: r.name, phone: s(r.phone), userId: s(r.userId) }),
    title: (r) => r.name,
    save: saveDriver, remove: removeDriver, removeText: (r) => `Driver ${r.name}`,
  }),
  entity<md.UserRow>({
    slug: "pengguna", label: "pengguna", plural: "Pengguna",
    list: () => md.listUsers(), table: (rows) => <UserTable rows={rows} />,
    fields: (c) => userFields(c.clients, c.sites, c.transporters), defaults: { isActive: "true" },
    toValues: (r) => ({ id: r.id, name: r.name, username: r.username, roleCode: r.roleCode, clientId: s(r.clientId), siteId: s(r.siteId), transporterId: s(r.transporterId), isActive: String(r.isActive) }),
    title: (r) => r.name,
    save: saveUser, remove: removeUser, removeText: (r) => `Pengguna ${r.username}`,
  }),
];

export const findEntity = (slug: string) => ENTITIES.find((e) => e.slug === slug);

const opt = <T extends { id: string }>(rows: T[] | undefined, label: (r: T) => string): Opt[] =>
  (rows ?? []).map((r) => ({ value: r.id, label: label(r) }));

export async function loadCtx(): Promise<Ctx> {
  const [skus, sites, regions, transporters, users, clients] = await Promise.all([
    md.listSku(), md.listSites(), md.listRegions(), md.listTransporters(), md.listUsers(), md.listClients(),
  ]);
  return {
    skus: opt(skus.ok ? skus.data : [], (r) => `${r.code} ${r.name}`),
    sites: opt(sites.ok ? sites.data : [], (r) => r.name),
    regions: opt(regions.ok ? regions.data : [], (r) => r.name),
    transporters: opt(transporters.ok ? transporters.data : [], (r) => r.name),
    users: opt(users.ok ? users.data : [], (r) => r.username),
    clients: opt(clients.ok ? clients.data : [], (r) => r.name),
  };
}
