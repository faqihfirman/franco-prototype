"use client";

import Link from "next/link";
import { DataTable } from "@/components/ds/data-table";
import type { Column } from "@/components/ds/responsive-table";
import { StatusBadge } from "@/components/ds/status-badge";
import type { DocumentRow } from "@/features/documents/types";
import { formatDateShort, formatLiter } from "@/lib/format";

export function DocTable({ rows }: { rows: DocumentRow[] }) {
  const columns: Column<DocumentRow>[] = [
    { key: "no", header: "No. dokumen", role: "title", sortable: true, cell: (r) => <Link href={`/dokumen/${r.id}`} className="touch-link font-medium underline-offset-4 hover:underline">{r.docNumber}</Link> },
    { key: "type", header: "Jenis", role: "field", cell: (r) => r.docType },
    { key: "st", header: "Status", role: "status", cell: (r) => <StatusBadge domain="doc" value={r.status} /> },
    { key: "date", header: "Tanggal", role: "field", sortable: true, cell: (r) => formatDateShort(r.docDate) },
    { key: "so", header: "SO", role: "field", cell: (r) => `${r.soNumber} (${r.poNumber})` },
    { key: "qty", header: "Jumlah", role: "field", cell: (r) => (r.quantity == null ? "-" : formatLiter(r.quantity)) },
    { key: "sig", header: "Tanda tangan", role: "field", cell: (r) => (r.docType === "BAST" ? (r.signature ? <StatusBadge domain="signature" value={r.signature.status} /> : <StatusBadge domain="signature" value="PENDING" />) : "-") },
  ];
  return (
    <DataTable
      columns={columns} rows={rows} rowKey={(r) => r.id} caption="Daftar dokumen" dateFilter={{ label: "Tanggal dokumen", value: (r) => r.docDate }}
      searchText={(r) => `${r.docNumber} ${r.soNumber} ${r.poNumber} ${r.clientName}`} searchPlaceholder="Cari nomor dokumen, SO, atau PO"
      sortValue={(r, k) => (k === "no" ? r.docNumber : r.docDate)} pageSize={10} pageSizeOptions={[5, 10, 25]}
      filters={[
        { id: "type", label: "Jenis", allLabel: "Semua jenis", options: ["LO", "SPP", "DO", "BAST"].map((v) => ({ value: v, label: v })), match: (r, v) => r.docType === v },
        { id: "status", label: "Status", allLabel: "Semua status", options: [{ value: "ISSUED", label: "Terbit" }, { value: "CANCELLED", label: "Dibatalkan" }], match: (r, v) => r.status === v },
      ]}
    />
  );
}
