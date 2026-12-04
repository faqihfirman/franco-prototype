import { requireSession } from "@/app/_fe/session";
import { EmptyState } from "@/components/ds/empty-state";
import { StatusBadge } from "@/components/ds/status-badge";
import { DriverShell } from "@/components/shell/driver-shell";
import { Card } from "@/components/ui/card";
import { getRoute, getShipment, getTrail } from "@/features/delivery";
import { formatLiter } from "@/lib/format";
import { AlertTriangle } from "lucide-react";
import { DriverActions } from "./driver-actions";
import { TripView } from "./trip-view";

export default async function PengirimanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession("DRIVER");
  const { id } = await params;
  const [res, route, trail] = await Promise.all([getShipment(id), getRoute(id), getTrail(id)]);
  if (!res.ok) return <DriverShell title="Pengiriman" activeTab="pengiriman"><EmptyState tone="danger" icon={AlertTriangle} title="Data tidak dapat dimuat" description={res.error.message} /></DriverShell>;
  const r = res.data;
  return (
    <DriverShell title={r.soNumber} activeTab="pengiriman">
      {route.ok ? <TripView status={r.status} route={route.data} trail={trail.ok ? trail.data : []} destination={r.destination} siteName={r.siteName} steps={{ acceptedAt: r.acceptedAt, startedAt: r.startedAt, endedAt: r.endedAt }} /> : null}
      <Card className="gap-3 p-4">
        <div className="flex items-center justify-between gap-2"><span className="text-h2">{r.skuName}</span><StatusBadge domain="shipment" value={r.status} /></div>
        <dl className="grid grid-cols-[6rem_1fr] gap-y-2 text-sm">
          <dt className="text-muted-foreground">Jumlah</dt><dd>{formatLiter(r.quantity)}</dd>
          <dt className="text-muted-foreground">Client</dt><dd>{r.clientName}</dd>
          <dt className="text-muted-foreground">Dari</dt><dd>{r.siteName}</dd>
          <dt className="text-muted-foreground">Tujuan</dt><dd>{r.destination ?? "-"}</dd>
          <dt className="text-muted-foreground">Kendaraan</dt><dd>{r.plateNumber}</dd>
        </dl>
      </Card>
      <DriverActions shipmentId={r.id} status={r.status} quantity={r.quantity} bastId={r.bastId} route={route.ok ? route.data : { origin: null, destination: null }} />
    </DriverShell>
  );
}
