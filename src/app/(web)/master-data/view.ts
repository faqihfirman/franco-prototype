import { formatDateShort, formatLiter, formatRupiah } from "@/lib/format";
import type {
  DriverRow, OatPriceRow, PriceRow, RegionRow, SiteRow, SkuWithPrice, TransporterRow, UserRow, VehicleRow,
} from "@/features/master-data/types";

export type ViewTone = "default" | "secondary" | "destructive" | "outline";
export type ViewData = {
  title: string;
  /** Satu baris di bawah judul, misalnya jenis data. */
  subtitle: string;
  badges?: { label: string; tone?: ViewTone }[];
  /** Angka atau nilai utama yang ditonjolkan di atas daftar rincian. */
  highlight?: { label: string; value: string };
  details: [label: string, value: string][];
};

const dash = (v: string | number | null | undefined) => (v == null || v === "" ? "-" : String(v));
const until = (v: string | null) => (v ? formatDateShort(v) : "Seterusnya");
const SITE_TYPE: Record<string, string> = { DEPOT: "Depot", TERMINAL: "Terminal", AIRPORT_DEPOT: "Depot bandara" };
const CATEGORY: Record<string, string> = { BBM: "BBM", AVTUR: "Avtur", PELUMAS: "Pelumas" };

type Rows = {
  sku: SkuWithPrice; harga: PriceRow; "harga-oat": OatPriceRow; site: SiteRow; wilayah: RegionRow;
  transportir: TransporterRow; kendaraan: VehicleRow; driver: DriverRow; pengguna: UserRow;
};
export type Slug = keyof Rows;

const builders: { [K in Slug]: (r: Rows[K]) => ViewData } = {
  sku: (r) => ({
    title: r.name, subtitle: `SKU ${r.code}`, badges: [{ label: CATEGORY[r.category] ?? r.category, tone: "secondary" }],
    highlight: { label: "Harga saat ini", value: r.currentPrice == null ? "Belum ada" : `${formatRupiah(r.currentPrice)} per ${r.unit}` },
    details: [["Kode", r.code], ["Nama", r.name], ["Kategori", CATEGORY[r.category] ?? r.category], ["Satuan", r.unit]],
  }),
  harga: (r) => ({
    title: `${r.skuCode} ${r.skuName}`, subtitle: "Harga jual",
    badges: [{ label: r.validUntil ? "Berjangka" : "Berlaku seterusnya", tone: r.validUntil ? "outline" : "secondary" }],
    highlight: { label: "Harga", value: formatRupiah(r.price) },
    details: [["SKU", `${r.skuCode} ${r.skuName}`], ["Berlaku dari", formatDateShort(r.validFrom)], ["Berlaku sampai", until(r.validUntil)]],
  }),
  "harga-oat": (r) => ({
    title: `${r.transporterName}`, subtitle: `Tarif OAT, ${r.siteName}`,
    highlight: { label: "Tarif OAT", value: formatRupiah(r.price) },
    details: [["Transportir", r.transporterName], ["Site", r.siteName], ["SKU", r.skuName], ["Berlaku dari", formatDateShort(r.validFrom)], ["Berlaku sampai", until(r.validUntil)]],
  }),
  site: (r) => ({
    title: r.name, subtitle: `Site ${r.code}`, badges: [{ label: SITE_TYPE[r.siteType] ?? r.siteType, tone: "secondary" }],
    details: [
      ["Kode", r.code], ["Wilayah", r.regionName], ["Alamat", dash(r.address)],
      ["Koordinat", r.latitude == null || r.longitude == null ? "-" : `${r.latitude}, ${r.longitude}`],
    ],
  }),
  wilayah: (r) => ({ title: r.name, subtitle: "Wilayah", details: [["Nama", r.name]] }),
  transportir: (r) => ({
    title: r.name, subtitle: "Transportir",
    details: [["Telepon", dash(r.phone)], ["Email", dash(r.email)], ["Alamat", dash(r.address)]],
  }),
  kendaraan: (r) => ({
    title: r.plateNumber, subtitle: "Kendaraan",
    highlight: { label: "Kapasitas", value: r.capacityLiter == null ? "-" : formatLiter(r.capacityLiter) },
    details: [["Transportir", r.transporterName], ["Jenis", dash(r.vehicleType)]],
  }),
  driver: (r) => ({
    title: r.name, subtitle: "Driver", badges: [{ label: r.userId ? "Akun terhubung" : "Tanpa akun", tone: r.userId ? "secondary" : "outline" }],
    details: [["Transportir", r.transporterName], ["Telepon", dash(r.phone)]],
  }),
  pengguna: (r) => ({
    title: r.name, subtitle: `@${r.username}`,
    badges: [{ label: r.roleName, tone: "secondary" }, { label: r.isActive ? "Aktif" : "Nonaktif", tone: r.isActive ? "default" : "destructive" }],
    details: [["Username", r.username], ["Peran", r.roleName]],
  }),
};

export function viewOf<K extends Slug>(slug: K, row: Rows[K]): ViewData {
  return builders[slug](row);
}
