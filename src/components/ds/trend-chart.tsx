"use client";

import { useId, useState } from "react";
import { formatDateShort } from "@/lib/format";
import { cn } from "@/lib/utils";

export type TrendSeriesPoint = { date: string; value: number; prev: number };
type Props = {
  title: string;
  points: TrendSeriesPoint[];
  /** Pemformat angka untuk tooltip, mis. formatLiter. */
  format: (n: number) => string;
  /** Warna lewat token CSS, mis. "var(--primary)". */
  color?: string;
  className?: string;
};

/** Angka sumbu ringkas: 12 rb, 1,5 jt. */
const compact = (v: number) => (v >= 1e6 ? `${+(v / 1e6).toFixed(1)} jt` : v >= 1e3 ? `${+(v / 1e3).toFixed(1)} rb` : `${Math.round(v * 10) / 10}`);
const W = 640, H = 200, PX = 8, PL = 40, PT = 12, PB = 22;

/**
 * Grafik area harian dengan garis putus-putus periode sebelumnya. Hover atau panah kiri kanan
 * menyorot satu hari dan menampilkan angkanya. Tabel ringkas tersembunyi untuk pembaca layar.
 */
export function TrendChart({ title, points, format, color = "var(--primary)", className }: Props) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const n = points.length;
  if (n < 2) return <p className="text-sm text-muted-foreground">Data belum cukup untuk grafik.</p>;
  const max = Math.max(1, ...points.map((p) => Math.max(p.value, p.prev)));
  const x = (i: number) => PL + (i / (n - 1)) * (W - PL - PX);
  const y = (v: number) => H - PB - (v / max) * (H - PT - PB);
  // Rata-rata bergerak 7 hari: memperlihatkan arah di tengah fluktuasi harian.
  const ma = points.map((_, i) => { const w = points.slice(Math.max(0, i - 6), i + 1); return w.reduce((a, p) => a + p.value, 0) / w.length; });
  const maLine = ma.map((v, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const peak = points.reduce((b, p, i) => (p.value > points[b].value ? i : b), 0);
  const line = (key: "value" | "prev") => points.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(p[key]).toFixed(1)}`).join(" ");
  const area = `${line("value")} L ${x(n - 1)} ${H - PB} L ${x(0)} ${H - PB} Z`;
  const ticks = [...new Set([0, 1, 2, 3, 4].map((k) => Math.round((k * (n - 1)) / 4)))];
  const a = active == null ? null : points[active];

  function move(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - r.left) / r.width;
    setActive(Math.max(0, Math.min(n - 1, Math.round(((rel * W - PL) / (W - PL - PX)) * (n - 1)))));
  }
  function key(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight") { e.preventDefault(); setActive((i) => Math.min(n - 1, (i ?? -1) + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); setActive((i) => Math.max(0, (i ?? n) - 1)); }
    if (e.key === "Escape") setActive(null);
  }

  return (
    <div className={cn("relative", className)}>
      <p className="mb-1 flex flex-wrap gap-x-4 text-caption">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 rounded" style={{ backgroundColor: color }} />Harian</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 rounded" style={{ backgroundColor: "var(--chart-3)" }} />Rata-rata 7 hari</span>
      </p>
      <svg role="img" aria-label={`Grafik ${title}`} tabIndex={0} viewBox={`0 0 ${W} ${H}`} className="h-52 w-full touch-none outline-none focus-visible:ring-3 focus-visible:ring-ring/50 rounded-lg"
        onPointerMove={move} onPointerLeave={() => setActive(null)} onKeyDown={key} onBlur={() => setActive(null)}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.22" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75, 1].map((g) => (<g key={g}><line x1={PL} x2={W - PX} y1={y(max * g)} y2={y(max * g)} stroke="var(--border)" strokeWidth="1" /><text x={PL - 6} y={y(max * g) + 3} textAnchor="end" fontSize="10" fill="var(--muted-foreground)">{compact(max * g)}</text></g>))}
        <line x1={PL} x2={W - PX} y1={H - PB} y2={H - PB} stroke="var(--border)" strokeWidth="1" />
        <path d={line("prev")} fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.7" vectorEffect="non-scaling-stroke" />
        <path d={area} fill={`url(#${id})`} />
        <path d={maLine} fill="none" stroke="var(--chart-3)" strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <circle cx={x(peak)} cy={y(points[peak].value)} r="3.5" fill={color} stroke="var(--background)" strokeWidth="1.5" />
        <path d={line("value")} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {ticks.map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize="11" fill="var(--muted-foreground)">{formatDateShort(`${points[i].date}T00:00:00+07:00`).slice(0, 5)}</text>)}
        {active != null ? (<>
          <line x1={x(active)} x2={x(active)} y1={PT} y2={H - PB} stroke="var(--muted-foreground)" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx={x(active)} cy={y(points[active].value)} r="4.5" fill={color} stroke="var(--background)" strokeWidth="2" />
        </>) : null}
      </svg>
      {a ? (
        <div role="status" className="pointer-events-none absolute top-0 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md"
          style={{ left: `${Math.min(78, Math.max(0, (x(active!) / W) * 100 - 8))}%` }}>
          <p className="font-medium">{formatDateShort(`${a.date}T00:00:00+07:00`)}</p>
          <p className="tabular-nums">{format(a.value)}</p>
          <p className="tabular-nums text-muted-foreground">Sebelumnya {format(a.prev)}</p>
          <p className="tabular-nums text-muted-foreground">Rata-rata 7 hari {format(ma[active!])}</p>
        </div>
      ) : null}
      <table className="sr-only"><caption>{title}</caption><thead><tr><th>Tanggal</th><th>Nilai</th><th>Periode sebelumnya</th></tr></thead>
        <tbody>{points.map((p) => <tr key={p.date}><td>{p.date}</td><td>{format(p.value)}</td><td>{format(p.prev)}</td></tr>)}</tbody></table>
    </div>
  );
}
