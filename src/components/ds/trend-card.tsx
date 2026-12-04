import { Card } from "@/components/ui/card";
import { Sparkline } from "@/components/ds/sparkline";
import { cn } from "@/lib/utils";

type TrendCardProps = {
  label: string;
  /** Kode atau satuan kecil di samping label, mis. "L" atau "SO". */
  unit?: string;
  value: string;
  /** Teks perubahan, mis. "+15,86 (+10,4%)". */
  delta: string;
  /** true bila perubahan itu kabar baik, false bila buruk. Menentukan warna, bukan arah panah. */
  good: boolean;
  /** Deret nilai untuk grafik, urut waktu. */
  series: number[];
  /** Keterangan periode untuk pembaca layar dan tooltip, mis. "7 hari terakhir". */
  period: string;
  className?: string;
};

/**
 * Kartu statistik berfluktuasi: angka utama, perubahan berwarna, dan grafik mini.
 * Warna hijau atau merah mengikuti arti (baik atau buruk), bukan naik atau turun.
 */
export function TrendCard({ label, unit, value, delta, good, series, period, className }: TrendCardProps) {
  const color = good ? "var(--success)" : "var(--danger)";
  return (
    <Card className={cn("gap-2 overflow-hidden pb-0", className)}>
      <div className="px-(--card-spacing)">
        <span className="text-label text-muted-foreground">
          {label}
          {unit ? <span className="ml-1 text-caption uppercase">{unit}</span> : null}
        </span>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0 px-(--card-spacing)">
        <span className="text-kpi">{value}</span>
        <span className={cn("text-sm font-medium tabular-nums", good ? "text-success" : "text-danger")} title={period}>
          {delta}
        </span>
      </div>
      <p className="sr-only">Tren {period}</p>
      <Sparkline values={series} color={color} className="mt-1 h-14 w-full" />
    </Card>
  );
}
