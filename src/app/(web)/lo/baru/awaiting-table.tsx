"use client";

import { DataTable } from "@/components/ds/data-table";
import type { Column } from "@/components/ds/responsive-table";
import { ActionButton } from "@/components/forms/action-button";
import type { SoAwaitingLo } from "@/features/inventory/types";
import { formatLiter } from "@/lib/format";
import { issueLoAction } from "../../stok/actions";

export function AwaitingTable({ rows, canIssue }: { rows: SoAwaitingLo[]; canIssue: boolean }) {
  const columns: Column<SoAwaitingLo>[] = [
    { key: "so", header: "No. SO", role: "title", cell: (r) => r.soNumber },
    { key: "po", header: "PO", role: "field", cell: (r) => r.poNumber },
    { key: "sku", header: "Produk", role: "field", cell: (r) => r.skuName },
    { key: "qty", header: "Jumlah", role: "field", cell: (r) => formatLiter(r.quantity) },
    { key: "site", header: "Site", role: "field", cell: (r) => r.siteName },
    {
      key: "act", header: "Aksi", role: "field",
      cell: (r) => canIssue
        ? <ActionButton action={() => issueLoAction(r.id)} confirm={{ title: "Terbitkan LO", description: `LO untuk ${r.soNumber}, ${formatLiter(r.quantity)} ${r.skuName}. Stok tersedia akan diperiksa.`, confirmLabel: "Terbitkan" }}>Terbitkan LO</ActionButton>
        : <span className="text-sm text-muted-foreground">Hanya Foreman</span>,
    },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} caption="SO menunggu LO" searchText={(r) => `${r.soNumber} ${r.poNumber} ${r.skuName}`} searchPlaceholder="Cari SO atau PO" />;
}
