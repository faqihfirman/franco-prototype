import { Truck } from "lucide-react";
import Link from "next/link";
import { requireSession } from "@/app/_fe/session";
import { EmptyState } from "@/components/ds/empty-state";
import { AchievementCard } from "@/components/ds/achievement-card";
import { StatusBadge } from "@/components/ds/status-badge";
import { DriverShell } from "@/components/shell/driver-shell";
import { Card } from "@/components/ui/card";
import { driverSummary, listShipments } from "@/features/delivery";
import { formatLiter } from "@/lib/format";

export default async function PengirimanPage() {
  await requireSession("DRIVER");
  const [res, summary] = await Promise.all([listShipments({ pageSize: 50 }), driverSummary()]);
  // Yang sedang berjalan di atas, lalu diterima, lalu baru ditugaskan.
  const order = { STARTED: 0, ACCEPTED: 1, ASSIGNED: 2, COMPLETED: 3 } as const;
  const rows = res.ok ? res.data.rows.filter((r) => r.status !== "COMPLETED").sort((a, b) => order[a.status] - order[b.status]) : [];
  return (
    <DriverShell title="Pengiriman" activeTab="pengiriman">
      {summary.ok ? <AchievementCard data={summary.data} /> : null}
      {!res.ok ? <EmptyState tone="danger" icon={Truck} title="Data tidak dapat dimuat" description={res.error.message} /> : rows.length === 0 ? (
        <EmptyState icon={Truck} title="Belum ada pengiriman" description="Tugas dari transportir akan muncul di sini." />
      ) : <h2 className="px-1 pt-1 text-sm font-medium">Tugas Anda ({rows.length})</h2>}
      {rows.map((r) => (
        <Link key={r.id} href={`/pengiriman/${r.id}`} className="block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Card className="gap-1 p-4">
            <div className="flex items-center justify-between gap-2"><span className="text-h2">{r.soNumber}</span><StatusBadge domain="shipment" value={r.status} /></div>
            <p className="text-sm">{r.skuName}, {formatLiter(r.quantity)}</p>
            <p className="truncate text-caption">{r.siteName} ke {r.destination ?? r.clientName}</p>
          </Card>
        </Link>
      ))}
    </DriverShell>
  );
}
