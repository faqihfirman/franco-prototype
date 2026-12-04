"use client";

import type { Column } from "@/components/ds/responsive-table";
import { DataTable } from "@/components/ds/data-table";
import { RowActions, type RowDelete } from "@/components/forms/row-actions";
import { formatDateShort, formatLiter, formatRupiah } from "@/lib/format";
import type {
  DriverRow, OatPriceRow, PriceRow, RegionRow, SiteRow, SkuWithPrice, TransporterRow, UserRow, VehicleRow,
} from "@/features/master-data/types";
import {
  removeDriver, removeOat, removePrice, removeRegion, removeSite, removeSku, removeTransporter, removeUser, removeVehicle,
} from "./actions";
import type { Opt } from "./fields";
import { viewOf, type Slug } from "./view";

const acts = <K extends Slug>(slug: K, row: Parameters<typeof viewOf<K>>[1], remove?: RowDelete) => (
  <RowActions basePath={`/master-data/${slug}`} id={(row as { id: string }).id} remove={remove} view={viewOf(slug, row)} />
);
const del = (label: string, what: string, action: () => Promise<import("@/app/_fe/result").ActionResult>): RowDelete => ({
  title: `Hapus ${label}`, description: `${what} akan dihapus. Tindakan ini tidak dapat dibatalkan.`, confirmLabel: `Hapus ${label}`, action,
});
const s = (v: unknown) => (v == null ? "" : String(v));

export function SkuTable({ rows }: { rows: SkuWithPrice[] }) {
  const columns: Column<SkuWithPrice>[] = [
    { key: "code", header: "Kode", role: "title", cell: (r) => r.code, sortable: true },
    { key: "name", header: "Nama", role: "field", cell: (r) => r.name, sortable: true },
    { key: "category", header: "Kategori", role: "field", cell: (r) => r.category },
    { key: "unit", header: "Satuan", role: "field", cell: (r) => r.unit },
    { key: "price", header: "Harga saat ini", role: "field", cell: (r) => (r.currentPrice == null ? "Belum ada" : formatRupiah(r.currentPrice)) },
    {
      key: "act", header: "Aksi", role: "field", cell: (r) => acts("sku", r, del("SKU", `SKU ${r.code}`, () => removeSku(r.id))),
    },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} caption="Daftar SKU" searchText={(r) => `${r.code} ${r.name}`} sortValue={(r, k) => s((r as Record<string, unknown>)[k])} searchPlaceholder="Cari SKU" filters={[{ id: "category", label: "Kategori", allLabel: "Semua kategori", options: [{ value: "BBM", label: "BBM" }, { value: "AVTUR", label: "Avtur" }, { value: "PELUMAS", label: "Pelumas" }], match: (r, v) => r.category === v }]} />;
}

export function PriceTable({ rows }: { rows: PriceRow[] }) {
  const columns: Column<PriceRow>[] = [
    { key: "sku", header: "SKU", role: "title", cell: (r) => `${r.skuCode} ${r.skuName}` },
    { key: "price", header: "Harga", role: "field", cell: (r) => formatRupiah(r.price), sortable: true },
    { key: "from", header: "Mulai", role: "field", cell: (r) => formatDateShort(r.validFrom) },
    { key: "until", header: "Sampai", role: "field", cell: (r) => (r.validUntil ? formatDateShort(r.validUntil) : "Seterusnya") },
    { key: "act", header: "Aksi", role: "field", cell: (r) => acts("harga", r, del("harga", `Harga ${r.skuCode}`, () => removePrice(r.id))) },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} caption="Harga jual" searchText={(r) => `${r.skuCode} ${r.skuName}`} sortValue={(r, k) => (k === "price" ? r.price : "")} />;
}

export function OatTable({ rows }: { rows: OatPriceRow[] }) {
  const columns: Column<OatPriceRow>[] = [
    { key: "t", header: "Transportir", role: "title", cell: (r) => r.transporterName },
    { key: "site", header: "Site", role: "field", cell: (r) => r.siteName },
    { key: "sku", header: "SKU", role: "field", cell: (r) => r.skuName },
    { key: "price", header: "Harga OAT", role: "field", cell: (r) => formatRupiah(r.price) },
    { key: "from", header: "Mulai", role: "field", cell: (r) => formatDateShort(r.validFrom) },
    { key: "until", header: "Sampai", role: "field", cell: (r) => (r.validUntil ? formatDateShort(r.validUntil) : "Seterusnya") },
    { key: "act", header: "Aksi", role: "field", cell: (r) => acts("harga-oat", r, del("harga OAT", `Harga OAT ${r.transporterName} ${r.siteName}`, () => removeOat(r.id))) },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} caption="Harga OAT" searchText={(r) => `${r.transporterName} ${r.siteName} ${r.skuName}`} />;
}

export function SiteTable({ rows, regions }: { rows: SiteRow[]; regions: Opt[] }) {
  const columns: Column<SiteRow>[] = [
    { key: "name", header: "Site", role: "title", cell: (r) => `${r.code} ${r.name}`, sortable: true },
    { key: "region", header: "Wilayah", role: "field", cell: (r) => r.regionName },
    { key: "type", header: "Tipe", role: "field", cell: (r) => r.siteType },
    { key: "act", header: "Aksi", role: "field", cell: (r) => acts("site", r, del("site", `Site ${r.code}`, () => removeSite(r.id))) },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} caption="Site" searchText={(r) => `${r.code} ${r.name} ${r.regionName}`} sortValue={(r) => r.name} searchPlaceholder="Cari site" filters={[{ id: "region", label: "Wilayah", allLabel: "Semua wilayah", options: regions, match: (r, v) => r.regionId === v }]} />;
}

export function TransporterTable({ rows }: { rows: TransporterRow[] }) {
  const columns: Column<TransporterRow>[] = [
    { key: "name", header: "Transportir", role: "title", cell: (r) => r.name },
    { key: "phone", header: "Telepon", role: "field", cell: (r) => r.phone ?? "-" },
    { key: "email", header: "Email", role: "field", cell: (r) => r.email ?? "-" },
    { key: "act", header: "Aksi", role: "field", cell: (r) => acts("transportir", r, del("transportir", `Transportir ${r.name}`, () => removeTransporter(r.id))) },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} caption="Transportir" searchText={(r) => r.name} />;
}

export function VehicleTable({ rows }: { rows: VehicleRow[] }) {
  const columns: Column<VehicleRow>[] = [
    { key: "plate", header: "Plat", role: "title", cell: (r) => r.plateNumber },
    { key: "t", header: "Transportir", role: "field", cell: (r) => r.transporterName },
    { key: "type", header: "Jenis", role: "field", cell: (r) => r.vehicleType ?? "-" },
    { key: "cap", header: "Kapasitas", role: "field", cell: (r) => (r.capacityLiter == null ? "-" : formatLiter(r.capacityLiter)) },
    { key: "act", header: "Aksi", role: "field", cell: (r) => acts("kendaraan", r, del("kendaraan", `Kendaraan ${r.plateNumber}`, () => removeVehicle(r.id))) },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} caption="Kendaraan" searchText={(r) => `${r.plateNumber} ${r.transporterName}`} />;
}

export function DriverTable({ rows }: { rows: DriverRow[] }) {
  const columns: Column<DriverRow>[] = [
    { key: "name", header: "Driver", role: "title", cell: (r) => r.name },
    { key: "t", header: "Transportir", role: "field", cell: (r) => r.transporterName },
    { key: "phone", header: "Telepon", role: "field", cell: (r) => r.phone ?? "-" },
    { key: "act", header: "Aksi", role: "field", cell: (r) => acts("driver", r, del("driver", `Driver ${r.name}`, () => removeDriver(r.id))) },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} caption="Driver" searchText={(r) => `${r.name} ${r.transporterName}`} />;
}

export function UserTable({ rows }: { rows: UserRow[] }) {
  const columns: Column<UserRow>[] = [
    { key: "name", header: "Nama", role: "title", cell: (r) => r.name, sortable: true },
    { key: "username", header: "Username", role: "field", cell: (r) => r.username },
    { key: "role", header: "Peran", role: "field", cell: (r) => r.roleName },
    { key: "active", header: "Status", role: "field", cell: (r) => (r.isActive ? "Aktif" : "Nonaktif") },
    { key: "act", header: "Aksi", role: "field", cell: (r) => acts("pengguna", r, del("pengguna", `Pengguna ${r.username}`, () => removeUser(r.id))) },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} caption="Pengguna" searchText={(r) => `${r.name} ${r.username}`} sortValue={(r) => r.name} />;
}

export function RegionTable({ rows }: { rows: RegionRow[] }) {
  const columns: Column<RegionRow>[] = [
    { key: "name", header: "Wilayah", role: "title", cell: (r) => r.name, sortable: true },
    {
      key: "act", header: "Aksi", role: "field", cell: (r) => acts("wilayah", r, del("wilayah", `Wilayah ${r.name}`, () => removeRegion(r.id))),
    },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} caption="Wilayah" searchText={(r) => r.name} sortValue={(r) => r.name} searchPlaceholder="Cari wilayah" />;
}
