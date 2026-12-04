import { requireSession } from "@/app/_fe/session";
import { ErrorState } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getAssignOptions, listPendingAssignments } from "@/features/delivery";
import { formatLiter } from "@/lib/format";
import { AssignForm } from "./assign-form";

export default async function TugaskanPage({ params }: { params: Promise<{ soId: string }> }) {
  await requireSession("TRANSPORTER");
  const { soId } = await params;
  const [pending, opts] = await Promise.all([listPendingAssignments(), getAssignOptions()]);
  if (!pending.ok) return <ErrorState message={pending.error.message} />;
  if (!opts.ok) return <ErrorState message={opts.error.message} />;
  const so = pending.data.find((r) => r.salesOrderId === soId);
  if (!so) return <ErrorState message="SO tidak ditemukan atau sudah ditugaskan." />;
  return (
    <>
      <PageHeader title={`Tugaskan ${so.soNumber}`} subtitle={`${so.clientName}, ${so.skuName} ${formatLiter(so.quantity)}`} />
      <Card><CardContent className="grid gap-4 text-sm sm:grid-cols-3">
        <div><p className="text-label text-muted-foreground">Dari</p>{so.siteName}</div>
        <div className="sm:col-span-2"><p className="text-label text-muted-foreground">Tujuan</p>{so.destination ?? "-"}</div>
      </CardContent></Card>
      <AssignForm salesOrderId={soId} options={opts.data} quantity={so.quantity} />
    </>
  );
}
