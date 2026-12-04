import { requireSession } from "@/app/_fe/session";
import { WithData } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { getPoFormData } from "@/features/ordering";
import { PoForm } from "./po-form";

export default async function PoBaruPage() {
  await requireSession("CLIENT", "FOREMAN");
  const res = await getPoFormData();
  return (
    <>
      <PageHeader title="Buat PO" subtitle="Isi item, tujuan, dan penerima" />
      <WithData result={res}>{(d) => <PoForm data={d} />}</WithData>
    </>
  );
}
