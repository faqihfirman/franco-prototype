"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";

const LABEL: Record<string, string> = {
  beranda: "Beranda", pesanan: "Pesanan", armada: "Armada", stok: "Stok", ocr: "OCR BAST", riwayat: "Riwayat", akun: "Akun", tugaskan: "Tugaskan", lo: "Loading order", terbitkan: "Terbitkan", cetak: "Cetak", dokumen: "Dokumen", invoice: "Invoice",
  laporan: "Laporan", ketelusuran: "Ketelusuran", penugasan: "Penugasan", baru: "Tambah", ubah: "Ubah", proses: "Proses",
  "master-data": "Master data", sku: "SKU", harga: "Harga", "harga-oat": "Harga OAT", site: "Site", wilayah: "Wilayah",
  transportir: "Transportir", kendaraan: "Kendaraan", driver: "Driver", pengguna: "Pengguna",
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const label = (seg: string) => LABEL[seg] ?? seg.replace(/-/g, " ");

/** Jejak halaman di bar atas, dibentuk dari URL. Segmen terakhir adalah halaman aktif. */
export function Breadcrumbs() {
  const segs = usePathname().split("/").filter((s) => Boolean(s) && !UUID.test(s));
  if (segs.length === 0) return null;
  return (
    <nav aria-label="Jejak halaman" className="min-w-0">
      <ol className="flex items-center gap-1 text-sm">
        {segs.map((seg, i) => {
          const href = `/${segs.slice(0, i + 1).join("/")}`;
          const last = i === segs.length - 1;
          return (
            <Fragment key={href}>
              {i > 0 ? <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground" /> : null}
              <li className={last ? "truncate font-medium" : "hidden text-muted-foreground sm:block"}>
                {last ? <span aria-current="page">{label(seg)}</span> : <Link href={href} className="hover:text-foreground">{label(seg)}</Link>}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
