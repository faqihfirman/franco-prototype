"use client";

import Link from "next/link";
import { DataTable, type TableFilter } from "@/components/ds/data-table";
import type { Column } from "@/components/ds/responsive-table";
import { Badge } from "@/components/ui/badge";
import type { StockRow } from "@/features/inventory/types";
import { formatLiter } from "@/lib/format";
import { TONE_CLASS } from "@/lib/status";
import { cn } from "@/lib/utils";

/** Tabel stok per produk dan site: bisa dicari, difilter, dan diurutkan. Tersedia merah bila di bawah minimum. */
export function StockTable({ rows }: { rows: StockRow[] }) {
  const sites = [...new Map(rows.map((r) => [r.siteId, r.siteName])).entries()].map(([value, label]) => ({ value, label }));
  const columns: Column<StockRow>[] = [
    { key: "product", header: "Produk", role: "title", sortable: true, cell: (r) => <Link href={`/stok/${r.stockBalanceId}`} className="touch-link font-medium underline-offset-4 hover:underline" aria-label={`Mutasi ${r.skuName} di ${r.siteName}`}>{r.skuName}<span className="ml-1.5 text-caption">{r.skuCode}</span></Link> },
    { key: "state", header: "Kondisi", role: "status", cell: (r) => <Badge variant="outline" className={cn("h-6 px-2.5", TONE_CLASS[r.belowMin ? "danger" : "success"])}>{r.belowMin ? "Di bawah minimum" : "Aman"}</Badge> },
    { key: "site", header: "Site", role: "field", sortable: true, cell: (r) => r.siteName },
    { key: "saldo", header: "Saldo resmi", role: "field", sortable: true, className: "tabular-nums", cell: (r) => formatLiter(r.saldo) },
    { key: "alloc", header: "Dialokasikan", role: "field", sortable: true, className: "tabular-nums", cell: (r) => formatLiter(r.dialokasikan) },
    { key: "avail", header: "Tersedia", role: "field", sortable: true, className: "tabular-nums", cell: (r) => <span className={cn("font-medium", r.belowMin && "text-danger")}>{formatLiter(r.tersedia)}</span> },
    { key: "min", header: "Minimum", role: "field", sortable: true, className: "tabular-nums", cell: (r) => formatLiter(r.minQuantity) },
  ];
  const filters: TableFilter<StockRow>[] = [
    { id: "site", label: "Site", allLabel: "Semua site", options: sites, match: (r, v) => r.siteId === v },
    { id: "state", label: "Kondisi", allLabel: "Semua kondisi", options: [{ value: "low", label: "Di bawah minimum" }, { value: "ok", label: "Aman" }], match: (r, v) => (v === "low") === r.belowMin },
  ];
  return (
    <DataTable
      columns={columns} rows={rows} rowKey={(r) => r.stockBalanceId} caption="Daftar stok" filters={filters}
      searchText={(r) => `${r.skuCode} ${r.skuName} ${r.siteName}`} searchPlaceholder="Cari produk atau site"
      sortValue={(r, k) => (k === "product" ? r.skuName : k === "site" ? r.siteName : k === "saldo" ? r.saldo : k === "alloc" ? r.dialokasikan : k === "avail" ? r.tersedia : r.minQuantity)}
      pageSize={10} pageSizeOptions={[5, 10, 25]}
    />
  );
}
