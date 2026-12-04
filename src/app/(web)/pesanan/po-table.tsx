"use client";

import Link from "next/link";
import { DataTable, type TableFilter } from "@/components/ds/data-table";
import { StatusBadge } from "@/components/ds/status-badge";
import type { Column } from "@/components/ds/responsive-table";
import { buttonVariants } from "@/components/ui/button";
import type { PoListRow } from "@/features/ordering/types";
import { formatDateShort, formatLiter } from "@/lib/format";

export function PoTable({ rows, canCreate }: { rows: PoListRow[]; canCreate: boolean }) {
  const columns: Column<PoListRow>[] = [
    { key: "po", header: "No. PO", role: "title", sortable: true, cell: (r) => <Link href={`/pesanan/${r.id}`} className="touch-link font-medium underline-offset-4 hover:underline">{r.poNumber}</Link> },
    { key: "status", header: "Status", role: "status", cell: (r) => <StatusBadge domain="po" value={r.status} /> },
    { key: "date", header: "Tanggal", role: "field", sortable: true, cell: (r) => formatDateShort(r.poDate) },
    { key: "client", header: "Client", role: "field", cell: (r) => `${r.clientName}, ${r.branchName}` },
    { key: "site", header: "Site", role: "field", cell: (r) => r.siteName },
    { key: "qty", header: "Total", role: "field", sortable: true, cell: (r) => `${formatLiter(r.totalQuantity)} (${r.itemCount} item)` },
    { key: "so", header: "SO", role: "field", cell: (r) => r.soCount },
  ];
  const filters: TableFilter<PoListRow>[] = [
    {
      id: "status", label: "Status", allLabel: "Semua status",
      options: [["SUBMITTED", "Diajukan"], ["VERIFIED", "Terverifikasi"], ["PROCESSING", "Diproses"], ["COMPLETED", "Selesai"], ["CANCELLED", "Dibatalkan"]].map(([value, label]) => ({ value, label })),
      match: (r, v) => r.status === v,
    },
  ];
  return (
    <DataTable
      columns={columns} rows={rows} rowKey={(r) => r.id} caption="Daftar PO" filters={filters} dateFilter={{ label: "Tanggal PO", value: (r) => r.poDate }}
      searchText={(r) => `${r.poNumber} ${r.clientName} ${r.branchName}`} searchPlaceholder="Cari nomor PO atau client"
      sortValue={(r, k) => (k === "po" ? r.poNumber : k === "date" ? r.poDate : r.totalQuantity)} pageSize={10} pageSizeOptions={[5, 10, 25]}
      actions={canCreate ? <Link href="/pesanan/baru" className={buttonVariants()}>Buat PO</Link> : undefined}
    />
  );
}
