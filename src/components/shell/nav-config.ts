import {
  BarChart3,
  Boxes,
  Car,
  ClipboardCheck,
  ClipboardList,
  Fuel,
  FileScan,
  FileText,
  Home,
  Map,
  MapPinned,
  Package,
  Receipt,
  Route,
  Tag,
  Truck,
  UserRound,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export type Role = "CLIENT" | "FOREMAN" | "MANAGEMENT" | "TRANSPORTER";

export type NavItem = { label: string; href: string; icon: LucideIcon };
/** Grup hanya judul teks, tidak punya ikon dan tidak bisa dilipat. Ikon ada di tiap halaman. */
export type NavGroup = { label: string; children: NavItem[] };
export type NavEntry = NavItem | NavGroup;
export const isGroup = (e: NavEntry): e is NavGroup => "children" in e;

export const ROLE_LABEL: Record<Role | "DRIVER", string> = {
  CLIENT: "Client",
  FOREMAN: "Foreman",
  MANAGEMENT: "Management",
  TRANSPORTER: "Transportir",
  DRIVER: "Driver",
};

/** Menu per peran (`.agent/05-workflow.md` bagian 6.1). Rute di bawah grup (web). */
export const NAV: Record<Role, NavEntry[]> = {
  CLIENT: [
    { label: "Beranda", href: "/beranda", icon: Home },
    { label: "Pesanan (PO)", href: "/pesanan", icon: ClipboardList },
    { label: "Dokumen", href: "/dokumen", icon: FileText },
    { label: "Invoice", href: "/invoice", icon: Receipt },
  ],
  FOREMAN: [
    { label: "Beranda", href: "/beranda", icon: Home },
    {
      label: "Operasional", children: [
        { label: "Stok", href: "/stok", icon: Boxes },
        { label: "Loading order", href: "/lo", icon: ClipboardCheck },
        { label: "Pesanan", href: "/pesanan", icon: ClipboardList },
        { label: "Dokumen", href: "/dokumen", icon: FileText },
        { label: "OCR BAST", href: "/ocr", icon: FileScan },
      ],
    },
    { label: "Laporan", href: "/laporan", icon: BarChart3 },
  ],
  MANAGEMENT: [
    { label: "Beranda", href: "/beranda", icon: Home },
    {
      label: "Operasional", children: [
        { label: "Pesanan", href: "/pesanan", icon: ClipboardList },
        { label: "Armada", href: "/armada", icon: Map },
        { label: "Stok", href: "/stok", icon: Boxes },
        { label: "Loading order", href: "/lo", icon: ClipboardCheck },
        { label: "Dokumen", href: "/dokumen", icon: FileText },
        { label: "OCR BAST", href: "/ocr", icon: FileScan },
      ],
    },
    {
      label: "Keuangan dan laporan", children: [
        { label: "Invoice", href: "/invoice", icon: Receipt },
        { label: "Laporan", href: "/laporan", icon: BarChart3 },
        { label: "Ketelusuran", href: "/ketelusuran", icon: Route },
      ],
    },
    {
      label: "Master data", children: [
        { label: "SKU", href: "/master-data/sku", icon: Package },
        { label: "Harga", href: "/master-data/harga", icon: Tag },
        { label: "Harga OAT", href: "/master-data/harga-oat", icon: Fuel },
        { label: "Site", href: "/master-data/site", icon: Warehouse },
        { label: "Wilayah", href: "/master-data/wilayah", icon: MapPinned },
        { label: "Transportir", href: "/master-data/transportir", icon: Truck },
        { label: "Kendaraan", href: "/master-data/kendaraan", icon: Car },
        { label: "Driver", href: "/master-data/driver", icon: UserRound },
        { label: "Pengguna", href: "/master-data/pengguna", icon: Users },
      ],
    },
  ],
  TRANSPORTER: [
    { label: "Beranda", href: "/beranda", icon: Home },
    { label: "Penugasan", href: "/penugasan", icon: Truck },
    { label: "Armada", href: "/armada", icon: Map },
    { label: "Invoice", href: "/invoice", icon: Receipt },
  ],
};
