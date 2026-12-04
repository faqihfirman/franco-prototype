"use client";

import { DataTable } from "@/components/ds/data-table";
import type { Column } from "@/components/ds/responsive-table";
import { StatusBadge } from "@/components/ds/status-badge";
import type { MovementRow } from "@/features/inventory/types";
import { formatDateShort, formatLiter } from "@/lib/format";

export function MovementTable({ rows }: { rows: MovementRow[] }) {
  const columns: Column<MovementRow>[] = [
    { key: "t", header: "Waktu", role: "title", cell: (r) => formatDateShort(r.createdAt) },
    { key: "type", header: "Jenis", role: "status", cell: (r) => <StatusBadge domain="movement" value={r.movementType} /> },
    { key: "qty", header: "Jumlah", role: "field", cell: (r) => formatLiter(r.quantity) },
    { key: "after", header: "Saldo sesudah", role: "field", cell: (r) => formatLiter(r.balanceAfter) },
    { key: "note", header: "Catatan", role: "field", cell: (r) => r.notes ?? "-" },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} caption="Mutasi stok" dateFilter={{ label: "Tanggal mutasi", value: (r) => r.createdAt }} searchText={(r) => `${r.notes ?? ""} ${r.movementType}`} searchPlaceholder="Cari catatan" pageSize={10} pageSizeOptions={[10, 25, 50]} />;
}
