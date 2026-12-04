import Link from "next/link";
import { requireSession } from "@/app/_fe/session";
import { TableCard, WithData } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { buttonVariants } from "@/components/ui/button";
import { listDocuments } from "@/features/documents";
import { DocTable } from "./doc-table";

export default async function DokumenPage() {
  const s = await requireSession("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER");
  const res = await listDocuments({ pageSize: 100 });
  return (
    <>
      <PageHeader
        title="Dokumen" subtitle="LO, SPP, DO, dan BAST sesuai hak akses Anda"
        actions={s.role === "FOREMAN" ? <Link href="/dokumen/terbitkan" className={buttonVariants()}>Terbitkan SPP atau DO</Link> : undefined}
      />
      <TableCard><WithData result={res}>{(d) => <DocTable rows={d.rows} />}</WithData></TableCard>
    </>
  );
}
