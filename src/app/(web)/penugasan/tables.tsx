"use client";

import Link from "next/link";
import { DataTable } from "@/components/ds/data-table";
import type { Column } from "@/components/ds/responsive-table";
import { StatusBadge } from "@/components/ds/status-badge";
import { buttonVariants } from "@/components/ui/button";
import type { PendingAssignment, ShipmentRow } from "@/features/delivery/types";
import { formatDateShort, formatLiter } from "@/lib/format";

export function PendingTable({ rows }: { rows: PendingAssignment[] }) {
  const columns: Column<PendingAssignment>[] = [
    { key: "so", header: "No. SO", role: "title", cell: (r) => r.soNumber },
    { key: "po", header: "PO", role: "field", cell: (r) => r.poNumber },
    { key: "c", header: "Client", role: "field", cell: (r) => r.clientName },
    { key: "sku", header: "Produk", role: "field", cell: (r) => `${r.skuName}, ${formatLiter(r.quantity)}` },
    { key: "from", header: "Dari", role: "field", cell: (r) => r.siteName },
    { key: "to", header: "Tujuan", role: "field", cell: (r) => r.destination ?? "-" },
    { key: "act", header: "Aksi", role: "field", cell: (r) => <Link href={`/penugasan/${r.salesOrderId}`} className={buttonVariants({ size: "sm" })}>Tugaskan</Link> },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.salesOrderId} caption="SO menunggu penugasan" searchText={(r) => `${r.soNumber} ${r.poNumber} ${r.clientName}`} searchPlaceholder="Cari SO, PO, atau client" pageSize={5} />;
}

export function ShipmentTable({ rows }: { rows: ShipmentRow[] }) {
  const columns: Column<ShipmentRow>[] = [
    { key: "so", header: "No. SO", role: "title", cell: (r) => r.soNumber },
    { key: "st", header: "Status", role: "status", cell: (r) => <StatusBadge domain="shipment" value={r.status} /> },
    { key: "d", header: "Driver", role: "field", cell: (r) => r.driverName },
    { key: "v", header: "Kendaraan", role: "field", cell: (r) => r.plateNumber },
    { key: "sku", header: "Produk", role: "field", cell: (r) => `${r.skuName}, ${formatLiter(r.quantity)}` },
    { key: "t", header: "Mulai", role: "field", cell: (r) => (r.startedAt ? formatDateShort(r.startedAt) : "-") },
  ];
  return (
    <DataTable
      columns={columns} rows={rows} rowKey={(r) => r.id} caption="Pengiriman" searchText={(r) => `${r.soNumber} ${r.driverName} ${r.plateNumber}`} searchPlaceholder="Cari SO, driver, atau plat"
      pageSize={5} filters={[{ id: "status", label: "Status", allLabel: "Semua status", options: [["ASSIGNED", "Ditugaskan"], ["ACCEPTED", "Diterima"], ["STARTED", "Dalam perjalanan"], ["COMPLETED", "Selesai"]].map(([value, label]) => ({ value, label })), match: (r, v) => r.status === v }]}
    />
  );
}
