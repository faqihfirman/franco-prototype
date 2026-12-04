import { requireSession } from "@/app/_fe/session";
import { ErrorState } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { listOatPrices, listTransporters } from "@/features/master-data";
import { getPo } from "@/features/ordering";
import { ProsesForm } from "./proses-form";

export default async function ProsesPoPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession("MANAGEMENT");
  const { id } = await params;
  const [po, tr, oat] = await Promise.all([getPo(id), listTransporters(), listOatPrices()]);
  if (!po.ok) return <ErrorState message={po.error.message} />;
  return (
    <>
      <PageHeader title={`Proses ${po.data.poNumber}`} subtitle="Pilih transportir untuk setiap item. Item dengan transportir dan produk yang sama menjadi satu SO." />
      <ProsesForm po={po.data} transporters={tr.ok ? tr.data : []} oat={oat.ok ? oat.data : []} />
    </>
  );
}
