import Link from "next/link";
import { Download } from "lucide-react";
import { requireSession } from "@/app/_fe/session";
import { WithData } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { listClients, listSites } from "@/features/master-data";
import type { PoStatus } from "@/features/ordering/types";
import { searchPo } from "@/features/reporting";
import { PoFilterForm } from "./po-filter-form";
import { PoReportTable } from "./po-report-table";
import { ReportTabs } from "./report-tabs";

type SP = { q?: string; status?: string; from?: string; to?: string; client?: string; site?: string };

export default async function LaporanPage({ searchParams }: { searchParams: Promise<SP> }) {
  const s = await requireSession("CLIENT", "FOREMAN", "MANAGEMENT");
  const sp = await searchParams;
  const filter = { q: sp.q, status: (sp.status || undefined) as PoStatus | undefined, from: sp.from || undefined, to: sp.to || undefined, clientId: sp.client || undefined, siteId: sp.site || undefined };
  const [res, clients, sites] = await Promise.all([searchPo({ ...filter, pageSize: 100 }), listClients(), listSites()]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <>
      <PageHeader
        title="Laporan" subtitle="Cari PO dan lihat sampai tahap mana prosesnya"
        actions={<Link href={`/api/v1/reports/po${qs ? `?${qs}` : ""}`} className={buttonVariants({ variant: "outline" })}><Download aria-hidden />Ekspor CSV</Link>}
      />
      <ReportTabs active="po" showStock={s.role !== "CLIENT"} />
      <Card className="gap-4 p-4">
        <PoFilterForm values={sp} clients={s.role === "CLIENT" ? [] : clients.ok ? clients.data : []} sites={s.role === "FOREMAN" ? [] : sites.ok ? sites.data.map((x) => ({ id: x.id, name: x.name })) : []} />
      </Card>
      <Card className="gap-0 px-0 pt-4"><WithData result={res}>{(d) => <PoReportTable rows={d.rows} total={d.total} />}</WithData></Card>
    </>
  );
}
