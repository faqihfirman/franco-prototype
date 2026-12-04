"use client";

import { DataTable } from "@/components/ds/data-table";
import type { Column } from "@/components/ds/responsive-table";
import { StatusBadge } from "@/components/ds/status-badge";
import type { LoRow } from "@/features/inventory/types";
import { formatDateShort, formatLiter } from "@/lib/format";
import { cancelLoAction } from "../stok/actions";
import { CancelLoButton } from "./cancel-lo-button";

export function LoTable({ rows }: { rows: LoRow[] }) {
  const columns: Column<LoRow>[] = [
    { key: "no", header: "No. LO", role: "title", sortable: true, cell: (r) => r.docNumber },
    { key: "st", header: "Status", role: "status", cell: (r) => <StatusBadge domain="doc" value={r.status} /> },
    { key: "date", header: "Tanggal", role: "field", sortable: true, cell: (r) => formatDateShort(r.docDate) },
    { key: "so", header: "SO", role: "field", cell: (r) => `${r.soNumber} (${r.poNumber})` },
    { key: "sku", header: "Produk", role: "field", cell: (r) => r.skuName },
    { key: "qty", header: "Jumlah", role: "field", cell: (r) => formatLiter(r.quantity) },
    { key: "site", header: "Site", role: "field", cell: (r) => r.siteName },
    { key: "by", header: "Penerbit", role: "field", cell: (r) => r.issuedByName },
    { key: "act", header: "Aksi", role: "field", cell: (r) => (r.status === "ISSUED" ? <CancelLoButton docNumber={r.docNumber} onCancel={(note) => cancelLoAction(r.documentId, note)} /> : null) },
  ];
  return (
    <DataTable
      columns={columns} rows={rows} rowKey={(r) => r.documentId} caption="Daftar LO" dateFilter={{ label: "Tanggal LO", value: (r) => r.docDate }}
      searchText={(r) => `${r.docNumber} ${r.soNumber} ${r.poNumber} ${r.skuName}`} searchPlaceholder="Cari nomor LO, SO, atau PO"
      sortValue={(r, k) => (k === "no" ? r.docNumber : r.docDate)} pageSize={10} pageSizeOptions={[5, 10, 25]}
      filters={[{ id: "status", label: "Status", allLabel: "Semua status", options: [{ value: "ISSUED", label: "Terbit" }, { value: "CANCELLED", label: "Dibatalkan" }], match: (r, v) => r.status === v }]}
    />
  );
}
