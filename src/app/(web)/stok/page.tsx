import Link from "next/link";
import { requireSession } from "@/app/_fe/session";
import { TableCard, WithData } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { Boxes, CheckCircle2, ClipboardCheck, Layers } from "lucide-react";
import { KpiCard } from "@/components/ds/kpi-card";
import { buttonVariants } from "@/components/ui/button";
import { reconcile, stockReport } from "@/features/inventory";
import { formatLiter } from "@/lib/format";
import { StockTable } from "./stock-table";

export default async function StokPage() {
  await requireSession("FOREMAN", "MANAGEMENT");
  const [stock, rec] = await Promise.all([stockReport(), reconcile()]);
  const low = stock.ok ? stock.data.filter((r) => r.belowMin).length : 0;
  const diff = rec.ok ? rec.data.filter((r) => Math.abs(r.selisih) > 0.0001) : [];
  return (
    <>
      <PageHeader
        title="Stok" subtitle="Saldo resmi, dialokasikan untuk LO, dan tersedia"
        actions={<Link href="/lo" className={buttonVariants({ variant: "outline" })}>Loading order</Link>}
      />
      {stock.ok ? (
        <div className="grid grid-cols-1 gap-3 xs:grid-cols-2 sm:gap-4 xl:grid-cols-4">
          <KpiCard accent={1} icon={Boxes} label="Saldo resmi" value={formatLiter(stock.data.reduce((a, r) => a + r.saldo, 0))} footer={<>{stock.data.length} produk di <b>{new Set(stock.data.map((r) => r.siteId)).size}</b> site</>} />
          <KpiCard accent={4} icon={Layers} label="Dialokasikan" value={formatLiter(stock.data.reduce((a, r) => a + r.dialokasikan, 0))} footer="LO terbit, BAST belum ditandatangani" />
          <KpiCard
            accent={2} icon={CheckCircle2} label="Tersedia" value={formatLiter(stock.data.reduce((a, r) => a + r.tersedia, 0))}
            delta={low > 0 ? { text: `${low} produk di bawah minimum`, tone: "bad" } : { text: "Semua di atas minimum", tone: "good" }}
          />
          <KpiCard
            accent={5} icon={ClipboardCheck} label="Rekonsiliasi" value={rec.ok ? (diff.length === 0 ? "Selisih 0" : `${diff.length} selisih`) : "-"}
            delta={rec.ok ? (diff.length === 0 ? { text: "Saldo sama dengan mutasi", tone: "good" } : { text: "Periksa mutasi stok", tone: "bad" }) : undefined}
          />
        </div>
      ) : null}
      <TableCard><WithData result={stock}>{(rows) => <StockTable rows={rows} />}</WithData></TableCard>
    </>
  );
}
