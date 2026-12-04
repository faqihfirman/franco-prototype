import type { Field } from "@/components/forms/form-fields";

export type Opt = { value: string; label: string };

export const SKU_FIELDS: Field[] = [
  { name: "code", label: "Kode", required: true },
  { name: "name", label: "Nama", required: true },
  { name: "category", label: "Kategori", type: "select", options: [{ value: "BBM", label: "BBM" }, { value: "AVTUR", label: "Avtur" }, { value: "PELUMAS", label: "Pelumas" }] },
  { name: "unit", label: "Satuan", hint: "Contoh: L, KL, Drum" },
];

export const REGION_FIELDS: Field[] = [{ name: "name", label: "Nama wilayah", required: true }];

const ROLE_OPTS: Opt[] = [
  { value: "CLIENT", label: "Client" }, { value: "FOREMAN", label: "Foreman" }, { value: "MANAGEMENT", label: "Management" },
  { value: "TRANSPORTER", label: "Transportir" }, { value: "DRIVER", label: "Driver" },
];

export const priceFields = (skus: Opt[]): Field[] => [
  { name: "skuId", label: "SKU", type: "select", options: skus, required: true },
  { name: "price", label: "Harga (Rp per satuan)", type: "number", required: true },
  { name: "validFrom", label: "Berlaku dari", type: "date", required: true },
  { name: "validUntil", label: "Berlaku sampai", type: "date" },
];

export const oatFields = (skus: Opt[], sites: Opt[], transporters: Opt[]): Field[] => [
  { name: "siteId", label: "Site", type: "select", options: sites, required: true },
  { name: "skuId", label: "SKU", type: "select", options: skus, required: true },
  { name: "transporterId", label: "Transportir", type: "select", options: transporters, required: true },
  { name: "price", label: "Harga OAT (Rp)", type: "number", required: true },
  { name: "validFrom", label: "Berlaku dari", type: "date", required: true },
  { name: "validUntil", label: "Berlaku sampai", type: "date" },
];

export const siteFields = (regions: Opt[]): Field[] => [
  { name: "code", label: "Kode", required: true },
  { name: "name", label: "Nama", required: true },
  { name: "regionId", label: "Wilayah", type: "select", options: regions, required: true },
  { name: "siteType", label: "Tipe", type: "select", options: [{ value: "DEPOT", label: "Depot" }, { value: "TERMINAL", label: "Terminal" }, { value: "AIRPORT_DEPOT", label: "Depot bandara" }] },
  { name: "address", label: "Alamat", type: "textarea" },
  { name: "latitude", label: "Latitude", type: "number" },
  { name: "longitude", label: "Longitude", type: "number" },
];

export const transporterFields = (): Field[] => [
  { name: "name", label: "Nama", required: true },
  { name: "phone", label: "Telepon" },
  { name: "email", label: "Email" },
  { name: "address", label: "Alamat", type: "textarea" },
];

export const vehicleFields = (transporters: Opt[]): Field[] => [
  { name: "transporterId", label: "Transportir", type: "select", options: transporters, required: true },
  { name: "plateNumber", label: "Plat nomor", required: true },
  { name: "vehicleType", label: "Jenis" },
  { name: "capacityLiter", label: "Kapasitas (L)", type: "number" },
];

export const driverFields = (transporters: Opt[], users: Opt[]): Field[] => [
  { name: "transporterId", label: "Transportir", type: "select", options: transporters, required: true },
  { name: "name", label: "Nama", required: true },
  { name: "phone", label: "Telepon" },
  { name: "userId", label: "Akun login", type: "select", options: users },
];

export const userFields = (clients: Opt[], sites: Opt[], transporters: Opt[]): Field[] => [
  { name: "name", label: "Nama", required: true },
  { name: "username", label: "Username", required: true },
  { name: "roleCode", label: "Peran", type: "select", options: ROLE_OPTS, required: true },
  { name: "password", label: "Password", type: "password", hint: "Kosongkan bila tidak diubah" },
  { name: "clientId", label: "Client", type: "select", options: clients },
  { name: "siteId", label: "Site", type: "select", options: sites },
  { name: "transporterId", label: "Transportir", type: "select", options: transporters },
  { name: "isActive", label: "Status", type: "select", options: [{ value: "true", label: "Aktif" }, { value: "false", label: "Nonaktif" }] },
];

