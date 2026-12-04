import { requireSession } from "@/app/_fe/session";
import { TableCard, WithData } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { listPo } from "@/features/ordering";
import { PoTable } from "./po-table";

export default async function PesananPage() {
  const s = await requireSession("CLIENT", "FOREMAN", "MANAGEMENT");
  const res = await listPo({ pageSize: 200 });
  return (
    <>
      <PageHeader title="Pesanan (PO)" subtitle="Daftar purchase order sesuai hak akses Anda" />
      <TableCard>
        <WithData result={res}>{(d) => <PoTable rows={d.rows} canCreate={s.role === "CLIENT" || s.role === "FOREMAN"} />}</WithData>
      </TableCard>
    </>
  );
}
