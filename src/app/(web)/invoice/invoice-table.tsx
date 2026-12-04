"use client";

import Link from "next/link";
import { DataTable } from "@/components/ds/data-table";
import type { Column } from "@/components/ds/responsive-table";
import { StatusBadge } from "@/components/ds/status-badge";
import type { InvoiceRow } from "@/features/billing/types";
import { formatDateShort, formatRupiah } from "@/lib/format";

export function InvoiceTable({ rows, showType }: { rows: InvoiceRow[]; showType: boolean }) {
  const columns: Column<InvoiceRow>[] = [
    { key: "no", header: "No. invoice", role: "title", sortable: true, cell: (r) => <Link href={`/invoice/${r.id}`} className="touch-link font-medium underline-offset-4 hover:underline">{r.invoiceNumber}</Link> },
    { key: "st", header: "Status", role: "status", cell: (r) => <StatusBadge domain="invoice" value={r.status} /> },
    ...(showType ? [{ key: "type", header: "Tipe", role: "field", cell: (r: InvoiceRow) => (r.invoiceType === "CLIENT" ? "Client" : "Transportir") } as Column<InvoiceRow>] : []),
    { key: "party", header: "Pihak", role: "field", cell: (r) => r.partyName },
    { key: "period", header: "Periode", role: "field", cell: (r) => `${formatDateShort(r.periodStart)} sampai ${formatDateShort(r.periodEnd)}` },
    { key: "items", header: "SO", role: "field", cell: (r) => r.itemCount },
    { key: "total", header: "Total", role: "field", sortable: true, cell: (r) => <span className="tabular-nums">{formatRupiah(r.totalAmount)}</span> },
  ];
  return (
    <DataTable
      columns={columns} rows={rows} rowKey={(r) => r.id} caption="Daftar invoice" dateFilter={{ label: "Akhir periode", value: (r) => r.periodEnd }} searchText={(r) => `${r.invoiceNumber} ${r.partyName}`} searchPlaceholder="Cari nomor invoice atau pihak"
      sortValue={(r, k) => (k === "no" ? r.invoiceNumber : r.totalAmount)} pageSize={10} pageSizeOptions={[5, 10, 25]}
      filters={[
        { id: "status", label: "Status", allLabel: "Semua status", options: [["DRAFT", "Draf"], ["ISSUED", "Terbit"], ["PAID", "Lunas"]].map(([value, label]) => ({ value, label })), match: (r, v) => r.status === v },
        ...(showType ? [{ id: "type", label: "Tipe", allLabel: "Semua tipe", options: [{ value: "CLIENT", label: "Client" }, { value: "TRANSPORTER", label: "Transportir" }], match: (r: InvoiceRow, v: string) => r.invoiceType === v }] : []),
      ]}
    />
  );
}
