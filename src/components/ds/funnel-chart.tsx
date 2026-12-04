import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export type FunnelItem = { key: string; label: string; count: number; stuck: number; href: string };

/**
 * Corong tahap order. Satu baris per tahap: label, jumlah, persen terhadap tahap pertama, lalu batang
 * selebar kartu. Setiap baris menautkan ke daftar terfilter. Penanda macet selalu disertai teks.
 */
export function FunnelChart({ stages, stuckDays }: { stages: FunnelItem[]; stuckDays?: number }) {
  const first = Math.max(1, stages[0]?.count ?? 1);
  return (
    <ol className="flex flex-col gap-0.5">
      {stages.map((s, i) => {
        const col = `var(--chart-${[1, 4, 5, 2, 2][Math.floor((i * 5) / stages.length)]})`;
        const pct = Math.round((s.count / first) * 100);
        return (
          <li key={s.key}>
            <Link href={s.href} className="group flex flex-col gap-1.5 rounded-lg px-3 py-2 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50">
              <span className="flex items-baseline justify-between gap-2 text-sm">
                <span className="flex min-w-0 items-center gap-2"><span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: col }} /><span className="truncate">{s.label}</span></span>
                <span className="flex shrink-0 items-baseline gap-1.5 tabular-nums">
                  {s.stuck > 0 ? <span className="inline-flex items-center gap-1 text-caption text-warning"><AlertTriangle aria-hidden className="size-3" />{s.stuck} macet</span> : null}
                  <b className="font-medium">{s.count}</b>
                  <span className="w-10 text-right text-caption">{pct}%</span>
                </span>
              </span>
              <span className="block h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${Math.max(2, pct)}%`, backgroundColor: col }} /></span>
            </Link>
          </li>
        );
      })}
      {stuckDays ? <li className="px-3 pt-1 text-caption">Persen dari PO diajukan. Macet: tanpa aktivitas lebih dari {stuckDays} hari.</li> : null}
    </ol>
  );
}
