import { requireSession } from "@/app/_fe/session";
import { TableCard, WithData } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { listOcr } from "@/features/ocr";
import { OcrTable } from "./ocr-table";

export default async function OcrPage() {
  await requireSession("FOREMAN", "MANAGEMENT");
  const res = await listOcr({ pageSize: 100 });
  return (
    <>
      <PageHeader title="OCR BAST" subtitle="Hasil pembacaan foto BAST. Yang gagal diisi manual oleh Foreman" />
      <TableCard><WithData result={res}>{(d) => <OcrTable rows={d.rows} />}</WithData></TableCard>
    </>
  );
}
