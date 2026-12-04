"use client";

import { Download } from "lucide-react";
import { DataTable, type TableFilter } from "@/components/ds/data-table";
import { MeterBar } from "@/components/ds/meter-bar";
import type { Column } from "@/components/ds/responsive-table";
import { StatusBadge } from "@/components/ds/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { getStatus, type StatusValue } from "@/lib/status";

type ShipmentRow = {
  so: string;
  origin: string;
  destination: string;
  vehicle: string;
  driver: string;
  progress: number;
  status: StatusValue<"shipment">;
};

const ROWS: ShipmentRow[] = [
  { so: "SO-2026-0031", origin: "Depot Bandung", destination: "SPBU Cimahi", vehicle: "D 8821 AB", driver: "Budi", progress: 63, status: "STARTED" },
  { so: "SO-2026-0032", origin: "Depot Bandung", destination: "Bandara HLP", vehicle: "D 9102 XY", driver: "Agus", progress: 100, status: "COMPLETED" },
  { so: "SO-2026-0033", origin: "Terminal Cirebon", destination: "SPBU Kuningan", vehicle: "E 7710 CD", driver: "Rina", progress: 12, status: "ACCEPTED" },
  { so: "SO-2026-0034", origin: "Depot Bandung", destination: "SPBU Lembang", vehicle: "D 1203 KL", driver: "Dedi", progress: 0, status: "ASSIGNED" },
  { so: "SO-2026-0035", origin: "Terminal Cirebon", destination: "SPBU Majalengka", vehicle: "E 4410 FG", driver: "Sari", progress: 48, status: "STARTED" },
  { so: "SO-2026-0036", origin: "Depot Bandung", destination: "SPBU Garut", vehicle: "D 7731 HI", driver: "Joko", progress: 100, status: "COMPLETED" },
  { so: "SO-2026-0037", origin: "Depot Bandung", destination: "SPBU Soreang", vehicle: "D 5520 JK", driver: "Wawan", progress: 27, status: "ACCEPTED" },
  { so: "SO-2026-0038", origin: "Terminal Cirebon", destination: "SPBU Indramayu", vehicle: "E 2208 LM", driver: "Tono", progress: 81, status: "STARTED" },
  { so: "SO-2026-0039", origin: "Depot Bandung", destination: "Bandara Kertajati", vehicle: "D 3369 NO", driver: "Lina", progress: 0, status: "ASSIGNED" },
  { so: "SO-2026-0040", origin: "Terminal Cirebon", destination: "SPBU Sumber", vehicle: "E 9917 PQ", driver: "Eko", progress: 100, status: "COMPLETED" },
  { so: "SO-2026-0041", origin: "Depot Bandung", destination: "SPBU Padalarang", vehicle: "D 6648 RS", driver: "Yuli", progress: 55, status: "STARTED" },
  { so: "SO-2026-0042", origin: "Depot Bandung", destination: "SPBU Subang", vehicle: "T 1180 TU", driver: "Hadi", progress: 8, status: "ACCEPTED" },
];

const COLUMNS: Column<ShipmentRow>[] = [
  { key: "so", header: "SO", role: "title", sortable: true, cell: (r) => <span className="font-medium text-primary">{r.so}</span> },
  {
    key: "route",
    header: "Rute",
    cell: (r) => (
      <>
        {r.origin}
        <span className="text-caption"> ke </span>
        {r.destination}
      </>
    ),
  },
  {
    key: "vehicle",
    header: "Kendaraan",
    sortable: true,
    cell: (r) => (
      <>
        {r.vehicle}
        <span className="text-caption">, {r.driver}</span>
      </>
    ),
  },
  {
    key: "progress",
    header: "Progres",
    sortable: true,
    className: "md:w-44",
    cell: (r) => (
      <span className="flex min-w-24 items-center justify-end gap-2 md:justify-start">
        <MeterBar value={r.progress} tone={r.status === "COMPLETED" ? "success" : "info"} label={`Progres ${r.so}`} className="w-16 md:w-full" />
        <span className="text-caption w-9 text-right">{formatNumber(r.progress)}%</span>
      </span>
    ),
  },
  { key: "status", header: "Status", role: "status", sortable: true, cell: (r) => <StatusBadge domain="shipment" value={r.status} /> },
];

const FILTERS: TableFilter<ShipmentRow>[] = [
  {
    id: "status",
    label: "Status",
    allLabel: "Semua status",
    options: (["ASSIGNED", "ACCEPTED", "STARTED", "COMPLETED"] as const).map((v) => ({ value: v, label: getStatus("shipment", v).label })),
    match: (r, v) => r.status === v,
  },
  {
    id: "origin",
    label: "Site asal",
    allLabel: "Semua site",
    options: [
      { value: "Depot Bandung", label: "Depot Bandung" },
      { value: "Terminal Cirebon", label: "Terminal Cirebon" },
    ],
    match: (r, v) => r.origin === v,
  },
];

function sortValue(r: ShipmentRow, key: string): string | number {
  switch (key) {
    case "progress":
      return r.progress;
    case "vehicle":
      return r.vehicle;
    case "status":
      return getStatus("shipment", r.status).label;
    default:
      return r.so;
  }
}

export function ShipmentsTable() {
  return (
    <Card className="gap-0 px-0">
      <CardHeader className="pb-4">
        <CardTitle className="text-h2">Pengiriman aktif</CardTitle>
        <CardDescription>{ROWS.filter((r) => r.status === "STARTED").length} sedang di jalan, {ROWS.length} total</CardDescription>
      </CardHeader>
      <DataTable
        columns={COLUMNS}
        rows={ROWS}
        rowKey={(r) => r.so}
        caption="Daftar pengiriman aktif"
        searchText={(r) => `${r.so} ${r.origin} ${r.destination} ${r.vehicle} ${r.driver}`}
        searchPlaceholder="Cari SO, rute, kendaraan"
        filters={FILTERS}
        sortValue={sortValue}
        actions={
          <Button variant="outline" size="icon" aria-label="Ekspor CSV">
            <Download aria-hidden className="size-4" />
          </Button>
        }
      />
    </Card>
  );
}
