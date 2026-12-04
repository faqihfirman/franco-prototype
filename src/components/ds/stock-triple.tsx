import { MeterBar } from "@/components/ds/meter-bar";
import { StatusBadge } from "@/components/ds/status-badge";
import { formatLiter, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

type StockTripleProps = {
  site: string;
  product: string;
  /** Saldo resmi (stock_balance.quantity) */
  official: number;
  /** Dialokasikan (LO ISSUED yang BAST-nya belum SIGNED) */
  allocated: number;
  /** Batas minimum (min_quantity) */
  minimum: number;
};

/**
 * Tiga angka stok yang wajib tampil bersama: saldo resmi, dialokasikan, tersedia.
 * Penanda di bawah minimum memakai Tersedia. Ponsel: daftar definisi 3 baris.
 */
export function StockTriple({ site, product, official, allocated, minimum }: StockTripleProps) {
  const available = official - allocated;
  const below = available < minimum;
  const pct = official > 0 ? (available / official) * 100 : 0;

  const rows = [
    { label: "Saldo resmi", value: official, emphasize: false },
    { label: "Dialokasikan", value: allocated, emphasize: false },
    { label: "Tersedia", value: available, emphasize: true },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-h2 truncate">{product}</p>
          <p className="text-caption">{site}</p>
        </div>
        {below ? <StatusBadge domain="stock" value="BELOW_MIN" /> : null}
      </div>
      <dl className="grid grid-cols-1 gap-1 sm:grid-cols-3 sm:gap-3">
        {rows.map((r) => (
          <div
            key={r.label}
            className="flex items-baseline justify-between gap-2 sm:flex-col sm:items-start sm:justify-start sm:gap-0.5"
          >
            <dt className="text-label text-muted-foreground">{r.label}</dt>
            <dd
              className={cn(
                "tabular-nums",
                r.emphasize ? "text-stat" : "text-sm",
                r.emphasize && below && "text-danger",
              )}
            >
              {formatLiter(r.value)}
            </dd>
          </div>
        ))}
      </dl>
      <MeterBar
        value={pct}
        tone={below ? "danger" : "info"}
        label={`Tersedia ${formatNumber(Math.round(pct))} persen dari saldo`}
      />
      <p className="text-caption">Minimum {formatLiter(minimum)}</p>
    </div>
  );
}
