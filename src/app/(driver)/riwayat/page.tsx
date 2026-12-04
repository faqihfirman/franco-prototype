import { Clock } from "lucide-react";
import { requireSession } from "@/app/_fe/session";
import { AchievementCard } from "@/components/ds/achievement-card";
import { EmptyState } from "@/components/ds/empty-state";
import { DriverShell } from "@/components/shell/driver-shell";
import { driverSummary, listShipments } from "@/features/delivery";
import { RiwayatList, type HistoryRow } from "./riwayat-list";

export default async function RiwayatPage() {
  await requireSession("DRIVER");
  const [res, summary] = await Promise.all([listShipments({ status: "COMPLETED", pageSize: 200 }), driverSummary()]);
  const rows: HistoryRow[] = (res.ok ? res.data.rows : []).filter((r) => r.endedAt).map((r) => ({
    id: r.id, soNumber: r.soNumber, skuName: r.skuName, quantity: r.quantity, siteName: r.siteName, destination: r.destination, clientName: r.clientName, endedAt: r.endedAt!,
  }));
  // Hari ini (WIB) dari basis data lewat ringkasan, konsisten dengan perhitungan capaian.
  const today = summary.ok ? summary.data.week.find((d) => d.today)?.date ?? "" : "";
  return (
    <DriverShell title="Riwayat" activeTab="riwayat">
      {summary.ok ? <AchievementCard data={summary.data} compact /> : null}
      {!res.ok ? <EmptyState tone="danger" icon={Clock} title="Data tidak dapat dimuat" description={res.error.message} /> : <RiwayatList rows={rows} today={today} />}
    </DriverShell>
  );
}
