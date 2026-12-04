import { notFound } from "next/navigation";
import { requireSession } from "@/app/_fe/session";
import { ErrorState } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { EntityForm } from "@/components/forms/entity-form";
import { findEntity, loadCtx } from "../../../entities";

export default async function EntityEditPage({ params }: { params: Promise<{ entity: string; id: string }> }) {
  await requireSession("MANAGEMENT");
  const { entity, id } = await params;
  const e = findEntity(entity);
  if (!e) notFound();
  const ctx = await loadCtx();
  const result = await e.list(ctx);
  if (!result.ok) return <ErrorState message={result.error.message} />;
  const row = (result.data as { id: string }[]).find((r) => r.id === id);
  if (!row) notFound();
  const back = `/master-data/${e.slug}`;
  return (
    <>
      <PageHeader title={`Ubah ${e.label}`} subtitle={e.title(row as never)} />
      <EntityForm fields={e.fields(ctx)} initial={e.toValues(row as never)} action={e.save} backHref={back} />
    </>
  );
}
