import Link from "next/link";
import { cn } from "@/lib/utils";

export type BarRow = { id: string; name: string; value: number; href: string | null };

/** Peringkat batang: nama, batang proporsional, angka. Baris menjadi tautan bila `href` ada. */
export function BarList({ rows, format, empty = "Belum ada data pada periode ini." }: { rows: BarRow[]; format: (n: number) => string; empty?: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((a, r) => a + r.value, 0) || 1;
  return (
    <ul className="flex flex-col gap-1">
      {rows.map((r, i) => {
        const col = `var(--chart-${[1, 2, 4, 5, 3][i % 5]})`;
        const inner = (
          <>
            <span className="flex min-w-0 items-center gap-2 text-sm" title={r.name}><span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: col }} /><span className="truncate">{r.name}</span></span>
            <span className="flex items-center gap-3">
              <span className="block h-2 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, backgroundColor: col }} /></span>
              <span className="shrink-0 text-sm tabular-nums">{format(r.value)} <span className="inline-block w-9 text-right text-caption">{Math.round((r.value / total) * 100)}%</span></span>
            </span>
          </>
        );
        return (
          <li key={r.id}>
            {r.href
              ? <Link href={r.href} className={cn("flex flex-col gap-1.5 rounded-lg px-2 py-2 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50")}>{inner}</Link>
              : <div className="flex flex-col gap-1.5 px-2 py-2">{inner}</div>}
          </li>
        );
      })}
    </ul>
  );
}
