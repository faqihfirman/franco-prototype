import { requireSession } from "@/app/_fe/session";
import { WithData } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { listPendingAssignments, listShipments } from "@/features/delivery";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { PendingTable, ShipmentTable } from "./tables";

export default async function PenugasanPage() {
  await requireSession("TRANSPORTER");
  const [pending, ships] = await Promise.all([listPendingAssignments(), listShipments({ pageSize: 100 })]);
  return (
    <>
      <PageHeader title="Penugasan pengiriman" subtitle="Pilih driver dan kendaraan untuk setiap SO yang DO-nya sudah terbit" />
      <Card className="gap-0 px-0 pt-4">
        <CardHeader className="pb-3"><CardTitle className="text-h2">Menunggu penugasan</CardTitle></CardHeader>
        <WithData result={pending}>{(rows) => <PendingTable rows={rows} />}</WithData>
      </Card>
      <Card className="gap-0 px-0 pt-4">
        <CardHeader className="pb-3"><CardTitle className="text-h2">Pengiriman</CardTitle></CardHeader>
        <WithData result={ships}>{(d) => <ShipmentTable rows={d.rows} />}</WithData>
      </Card>
    </>
  );
}
