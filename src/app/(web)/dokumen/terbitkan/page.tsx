import { requireSession } from "@/app/_fe/session";
import { TableCard, WithData } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { listPendingIssue } from "@/features/documents";
import { PendingTable } from "./pending-table";

export default async function TerbitkanPage() {
  await requireSession("FOREMAN");
  const res = await listPendingIssue();
  return (
    <>
      <PageHeader title="Terbitkan SPP dan DO" subtitle="Urutan: LO, lalu SPP, lalu DO untuk SO yang sama" />
      <TableCard><WithData result={res}>{(rows) => <PendingTable rows={rows} />}</WithData></TableCard>
    </>
  );
}
