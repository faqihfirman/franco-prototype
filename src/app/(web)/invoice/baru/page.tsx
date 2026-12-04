import { requireSession } from "@/app/_fe/session";
import { PageHeader } from "@/components/ds/page-header";
import { listClients, listTransporters } from "@/features/master-data";
import { GenerateForm } from "./generate-form";

export default async function InvoiceBaruPage() {
  await requireSession("MANAGEMENT");
  const [clients, transporters] = await Promise.all([listClients(), listTransporters()]);
  return (
    <>
      <PageHeader title="Buat invoice" subtitle="Dari pengiriman selesai pada satu periode. SO yang sudah ditagih tidak ikut lagi" />
      <GenerateForm clients={clients.ok ? clients.data : []} transporters={transporters.ok ? transporters.data.map((t) => ({ id: t.id, name: t.name })) : []} />
    </>
  );
}
