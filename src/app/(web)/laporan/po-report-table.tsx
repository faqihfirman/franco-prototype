"use client";

import Link from "next/link";
import { DataTable } from "@/components/ds/data-table";
import type { Column } from "@/components/ds/responsive-table";
import { StatusBadge } from "@/components/ds/status-badge";
import { Badge } from "@/components/ui/badge";
import type { PoSearchRow } from "@/features/reporting/types";
import { formatDateShort, formatLiter } from "@/lib/format";

const PROGRESS: Record<PoSearchRow["progress"], string> = {
  PO: "Diajukan", SO: "Dipecah ke SO", LO: "LO terbit", DO: "DO terbit", KIRIM: "Dalam pengiriman", BAST: "BAST terbit", SELESAI: "Selesai",
};

export function PoReportTable({ rows, total }: { rows: PoSearchRow[]; total: number }) {
  const columns: Column<PoSearchRow>[] = [
    { key: "po", header: "No. PO", role: "title", sortable: true, cell: (r) => <Link href={`/ketelusuran?po=${r.poNumber}`} className="touch-link font-medium underline-offset-4 hover:underline">{r.poNumber}</Link> },
    { key: "st", header: "Status", role: "status", cell: (r) => <StatusBadge domain="po" value={r.status} /> },
    { key: "pr", header: "Tahap", role: "field", cell: (r) => <Badge variant="outline">{PROGRESS[r.progress]}</Badge> },
    { key: "date", header: "Tanggal", role: "field", sortable: true, cell: (r) => formatDateShort(r.poDate) },
    { key: "c", header: "Client", role: "field", cell: (r) => `${r.clientName}, ${r.branchName}` },
    { key: "site", header: "Site", role: "field", cell: (r) => r.siteName },
    { key: "qty", header: "Total", role: "field", sortable: true, cell: (r) => formatLiter(r.totalQuantity) },
  ];
  return (
    <DataTable
      columns={columns} rows={rows} rowKey={(r) => r.id} caption={`${total} PO`} searchText={(r) => `${r.poNumber} ${r.clientName}`} searchPlaceholder="Saring hasil"
      sortValue={(r, k) => (k === "po" ? r.poNumber : k === "date" ? r.poDate : r.totalQuantity)} pageSize={10} pageSizeOptions={[5, 10, 25]}
    />
  );
}
