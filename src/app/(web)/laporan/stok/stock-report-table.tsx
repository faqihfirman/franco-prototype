"use client";

import { DataTable } from "@/components/ds/data-table";
import type { Column } from "@/components/ds/responsive-table";
import { StatusBadge } from "@/components/ds/status-badge";
import type { StockRow } from "@/features/inventory/types";
import { formatLiter } from "@/lib/format";

export function StockReportTable({ rows, selisih }: { rows: StockRow[]; selisih: Record<string, number> }) {
  const columns: Column<StockRow>[] = [
    { key: "sku", header: "Produk", role: "title", sortable: true, cell: (r) => `${r.skuCode} ${r.skuName}` },
    { key: "site", header: "Site", role: "field", sortable: true, cell: (r) => r.siteName },
    { key: "saldo", header: "Saldo resmi", role: "field", sortable: true, cell: (r) => formatLiter(r.saldo) },
    { key: "alloc", header: "Dialokasikan", role: "field", cell: (r) => formatLiter(r.dialokasikan) },
    { key: "avail", header: "Tersedia", role: "field", sortable: true, cell: (r) => <b className="font-medium tabular-nums">{formatLiter(r.tersedia)}</b> },
    { key: "min", header: "Minimum", role: "field", cell: (r) => formatLiter(r.minQuantity) },
    { key: "rec", header: "Selisih", role: "field", cell: (r) => (Math.abs(selisih[r.stockBalanceId] ?? 0) < 0.0001 ? "0" : formatLiter(selisih[r.stockBalanceId])) },
    { key: "st", header: "Status", role: "status", cell: (r) => (r.belowMin ? <StatusBadge domain="stock" value="BELOW_MIN" /> : <span className="text-sm text-muted-foreground">Aman</span>) },
  ];
  return (
    <DataTable
      columns={columns} rows={rows} rowKey={(r) => r.stockBalanceId} caption="Laporan stok" searchText={(r) => `${r.skuCode} ${r.skuName} ${r.siteName}`} searchPlaceholder="Cari produk atau site"
      sortValue={(r, k) => (k === "sku" ? r.skuName : k === "site" ? r.siteName : k === "saldo" ? r.saldo : r.tersedia)} pageSize={10} pageSizeOptions={[5, 10, 25]}
      filters={[{ id: "low", label: "Status", allLabel: "Semua", options: [{ value: "low", label: "Di bawah minimum" }], match: (r) => r.belowMin }]}
    />
  );
}
