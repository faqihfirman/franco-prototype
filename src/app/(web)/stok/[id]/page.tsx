import { requireSession } from "@/app/_fe/session";
import { TableCard, WithData } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { stockMovements } from "@/features/inventory";
import { MovementTable } from "./movement-table";

export default async function StokDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession("FOREMAN", "MANAGEMENT");
  const { id } = await params;
  const res = await stockMovements(id);
  return (
    <>
      <PageHeader title="Mutasi stok" subtitle="Riwayat masuk dan keluar beserta saldo sesudahnya" />
      <TableCard><WithData result={res}>{(rows) => <MovementTable rows={rows} />}</WithData></TableCard>
    </>
  );
}
