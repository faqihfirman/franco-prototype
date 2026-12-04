import { Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/app/_fe/session";
import { ErrorState, TableCard } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { buttonVariants } from "@/components/ui/button";
import { findEntity, loadCtx } from "../entities";

export default async function EntityListPage({ params }: { params: Promise<{ entity: string }> }) {
  await requireSession("MANAGEMENT");
  const e = findEntity((await params).entity);
  if (!e) notFound();
  const ctx = await loadCtx();
  const result = await e.list(ctx);
  return (
    <>
      <PageHeader
        title={e.plural}
        subtitle={`Master data: kelola ${e.label}`}
        actions={<Link href={`/master-data/${e.slug}/baru`} className={buttonVariants()}><Plus aria-hidden />Tambah</Link>}
      />
      <TableCard>{result.ok ? e.table(result.data as never[], ctx) : <ErrorState message={result.error.message} />}</TableCard>
    </>
  );

}
