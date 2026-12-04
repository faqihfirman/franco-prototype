import { notFound } from "next/navigation";
import { requireSession } from "@/app/_fe/session";
import { PageHeader } from "@/components/ds/page-header";
import { EntityForm } from "@/components/forms/entity-form";
import { findEntity, loadCtx } from "../../entities";

export default async function EntityCreatePage({ params }: { params: Promise<{ entity: string }> }) {
  await requireSession("MANAGEMENT");
  const e = findEntity((await params).entity);
  if (!e) notFound();
  const ctx = await loadCtx();
  const back = `/master-data/${e.slug}`;
  return (
    <>
      <PageHeader title={`Tambah ${e.label}`} subtitle="Isi data lalu simpan." />
      <EntityForm fields={e.fields(ctx)} initial={e.defaults} action={e.save} backHref={back} />
    </>
  );
}
