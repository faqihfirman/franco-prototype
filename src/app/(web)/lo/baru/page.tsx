import { requireSession } from "@/app/_fe/session";
import { TableCard, WithData } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { listSoAwaitingLo } from "@/features/inventory";
import { AwaitingTable } from "./awaiting-table";

export default async function LoBaruPage() {
  const s = await requireSession("FOREMAN", "MANAGEMENT");
  const res = await listSoAwaitingLo();
  return (
    <>
      <PageHeader title="Terbitkan LO" subtitle="SO yang siap dimuat. Penerbitan ditolak bila stok tersedia kurang." />
      <TableCard><WithData result={res}>{(rows) => <AwaitingTable rows={rows} canIssue={s.role === "FOREMAN"} />}</WithData></TableCard>
    </>
  );
}
