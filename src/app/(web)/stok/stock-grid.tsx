import Link from "next/link";
import { EmptyState } from "@/components/ds/empty-state";
import { StockTriple } from "@/components/ds/stock-triple";
import { Card } from "@/components/ui/card";
import type { StockRow } from "@/features/inventory/types";
import { Boxes } from "lucide-react";

/** Satu kartu StockTriple per produk dan site, tertaut ke riwayat mutasinya. */
export function StockGrid({ rows }: { rows: StockRow[] }) {
  if (rows.length === 0) return <Card><EmptyState icon={Boxes} title="Belum ada stok" description="Saldo stok muncul setelah data awal dimuat." /></Card>;
  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
      {rows.map((r) => (
        <Card key={r.stockBalanceId} className="transition-colors hover:bg-muted/40">
          <Link href={`/stok/${r.stockBalanceId}`} aria-label={`Mutasi ${r.skuName} di ${r.siteName}`} className="flex flex-col gap-3 px-(--card-spacing) outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <StockTriple site={r.siteName} product={`${r.skuCode} ${r.skuName}`} official={r.saldo} allocated={r.dialokasikan} minimum={r.minQuantity} />
            <span className="text-caption text-primary">Lihat mutasi</span>
          </Link>
        </Card>
      ))}
    </div>
  );
}
