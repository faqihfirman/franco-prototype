"use client";

import { DataTable } from "@/components/ds/data-table";
import type { Column } from "@/components/ds/responsive-table";
import { ActionButton } from "@/components/forms/action-button";
import { formatLiter } from "@/lib/format";
import { issueDoAction, issueSppAction } from "../actions";

type Row = { soId: string; soNumber: string; poNumber: string; loNumber: string; next: "SPP" | "DO"; quantity: number; unit: string };

export function PendingTable({ rows }: { rows: Row[] }) {
  const columns: Column<Row>[] = [
    { key: "so", header: "No. SO", role: "title", cell: (r) => r.soNumber },
    { key: "po", header: "PO", role: "field", cell: (r) => r.poNumber },
    { key: "lo", header: "LO", role: "field", cell: (r) => r.loNumber },
    { key: "qty", header: "Jumlah", role: "field", cell: (r) => formatLiter(r.quantity) },
    { key: "next", header: "Berikutnya", role: "field", cell: (r) => r.next },
    {
      key: "act", header: "Aksi", role: "field",
      cell: (r) => (
        <ActionButton
          action={() => (r.next === "SPP" ? issueSppAction(r.soId) : issueDoAction(r.soId))}
          confirm={{ title: `Terbitkan ${r.next}`, description: `${r.next} untuk ${r.soNumber} (${r.loNumber}).`, confirmLabel: `Terbitkan ${r.next}` }}
        >Terbitkan {r.next}</ActionButton>
      ),
    },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.soId} caption="SO menunggu SPP atau DO" searchText={(r) => `${r.soNumber} ${r.poNumber} ${r.loNumber}`} searchPlaceholder="Cari SO, PO, atau LO" />;
}
