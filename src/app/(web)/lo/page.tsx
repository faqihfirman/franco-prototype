import Link from "next/link";
import { requireSession } from "@/app/_fe/session";
import { TableCard, WithData } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { buttonVariants } from "@/components/ui/button";
import { listLo } from "@/features/inventory";
import { LoTable } from "./lo-table";

export default async function LoPage() {
  await requireSession("FOREMAN", "MANAGEMENT");
  const res = await listLo({ pageSize: 100 });
  return (
    <>
      <PageHeader
        title="Loading order" subtitle="LO terbit, dibatalkan, dan stok yang dialokasikan"
        actions={<Link href="/lo/baru" className={buttonVariants()}>Terbitkan LO</Link>}
      />
      <TableCard><WithData result={res}>{(d) => <LoTable rows={d.rows} />}</WithData></TableCard>
    </>
  );
}
