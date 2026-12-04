import { redirect } from "next/navigation";
import { requireSession } from "@/app/_fe/session";
import { ErrorState } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { getPo, getPoFormData } from "@/features/ordering";
import { PoForm } from "../../baru/po-form";

export default async function PoUbahPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession("CLIENT", "FOREMAN");
  const { id } = await params;
  const [po, form] = await Promise.all([getPo(id), getPoFormData()]);
  if (!po.ok) return <ErrorState message={po.error.message} />;
  if (!form.ok) return <ErrorState message={form.error.message} />;
  // PO hanya bisa diubah selama masih Diajukan (belum diverifikasi).
  if (po.data.status !== "SUBMITTED") redirect(`/pesanan/${id}`);
  const p = po.data;
  return (
    <>
      <PageHeader title={`Ubah ${p.poNumber}`} subtitle="PO masih bisa diubah sampai diverifikasi Management" />
      <PoForm
        data={form.data}
        initial={{
          id: p.id, branchId: p.branchId, siteId: p.siteId, poDate: p.poDate.slice(0, 10),
          recipientName: p.recipientName ?? "", recipientPhone: p.recipientPhone ?? "",
          recipientAddress: p.recipientAddress ?? "", notes: p.notes ?? "",
          lines: p.items.map((i) => ({ skuId: i.skuId, quantity: String(i.quantity) })),
        }}
      />
    </>
  );
}
