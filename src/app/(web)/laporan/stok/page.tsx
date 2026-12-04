import Link from "next/link";
import { Download } from "lucide-react";
import { requireSession } from "@/app/_fe/session";
import { PageHeader } from "@/components/ds/page-header";
import { WithData } from "@/app/_fe/page-parts";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { reconcile, stockReport } from "@/features/inventory";
import { ReportTabs } from "../report-tabs";
import { StockReportTable } from "./stock-report-table";

export default async function LaporanStokPage() {
  await requireSession("FOREMAN", "MANAGEMENT");
  const [stock, rec] = await Promise.all([stockReport(), reconcile()]);
  return (
    <>
      <PageHeader
        title="Laporan" subtitle="Stok per site dan produk: saldo resmi, dialokasikan, tersedia, dan rekonsiliasi"
        actions={<Link href="/api/v1/reports/stock" className={buttonVariants({ variant: "outline" })}><Download aria-hidden />Ekspor CSV</Link>}
      />
      <ReportTabs active="stok" showStock />
      <Card className="gap-0 px-0 pt-4">
        <WithData result={stock}>{(rows) => <StockReportTable rows={rows} selisih={rec.ok ? Object.fromEntries(rec.data.map((r) => [r.stockBalanceId, r.selisih])) : {}} />}</WithData>
      </Card>
    </>
  );
}
