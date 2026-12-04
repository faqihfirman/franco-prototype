"use client";

import Link from "next/link";
import { DataTable } from "@/components/ds/data-table";
import type { Column } from "@/components/ds/responsive-table";
import { StatusBadge } from "@/components/ds/status-badge";
import type { OcrResultRow } from "@/features/ocr/types";
import { formatDateShort } from "@/lib/format";

export function OcrTable({ rows }: { rows: OcrResultRow[] }) {
  const columns: Column<OcrResultRow>[] = [
    { key: "doc", header: "BAST", role: "title", cell: (r) => <Link href={`/ocr/${r.documentFileId}`} className="touch-link font-medium underline-offset-4 hover:underline">{r.docNumber}</Link> },
    { key: "st", header: "Status", role: "status", cell: (r) => <StatusBadge domain="ocr" value={r.status} /> },
    { key: "file", header: "Berkas", role: "field", cell: (r) => r.fileName },
    { key: "att", header: "Percobaan", role: "field", cell: (r) => `${r.attemptCount} dari 3` },
    { key: "err", header: "Keterangan", role: "field", cell: (r) => r.lastError ?? "-" },
    { key: "at", header: "Diproses", role: "field", cell: (r) => (r.processedAt ? formatDateShort(r.processedAt) : "Menunggu") },
  ];
  return (
    <DataTable
      columns={columns} rows={rows} rowKey={(r) => r.id} caption="Hasil OCR" searchText={(r) => `${r.docNumber} ${r.fileName}`} searchPlaceholder="Cari nomor BAST atau berkas"
      pageSize={10} pageSizeOptions={[5, 10, 25]}
      filters={[{ id: "status", label: "Status", allLabel: "Semua status", options: [["PENDING", "Menunggu"], ["PROCESSING", "Diproses"], ["SUCCESS", "Berhasil"], ["FAILED", "Gagal"], ["REVIEWED", "Ditinjau"]].map(([value, label]) => ({ value, label })), match: (r, v) => r.status === v }]}
    />
  );
}
