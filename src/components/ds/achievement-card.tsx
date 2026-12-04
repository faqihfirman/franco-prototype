import { Card } from "@/components/ui/card";
import type { DriverSummary } from "@/features/delivery/types";
import { formatLiter, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div className="min-w-0"><dd className={cn("whitespace-nowrap tabular-nums", strong ? "text-kpi" : "text-stat")}>{value}</dd><dt className="text-caption">{label}</dt></div>;
}

/**
 * Ringkasan data driver untuk tampilan awal PWA: tugas aktif per status, pengiriman selesai
 * (hari ini, minggu ini, bulan ini), batang mini tujuh hari, volume, dan client. `compact` hanya
 * angka selesai dan volume (Akun dan Riwayat).
 */
export function AchievementCard({ data, compact = false }: { data: DriverSummary; compact?: boolean }) {
  const weekTotal = data.week.reduce((a, d) => a + d.count, 0);
  const max = Math.max(1, ...data.week.map((d) => d.count));
  const activeTotal = data.active.assigned + data.active.accepted + data.active.started;
  return (
    <Card className="tint-card gap-4" style={{ "--tint": "var(--chart-1)" } as React.CSSProperties}>
      {compact ? null : (
        <div className="px-(--card-spacing)">
          <p className="text-caption">Tugas aktif</p>
          <dl className="mt-1 grid grid-cols-2 gap-x-2 gap-y-3 min-[380px]:grid-cols-4">
            <Stat strong label="Total" value={formatNumber(activeTotal)} />
            <Stat label="Ditugaskan" value={formatNumber(data.active.assigned)} />
            <Stat label="Diterima" value={formatNumber(data.active.accepted)} />
            <Stat label="Berjalan" value={formatNumber(data.active.started)} />
          </dl>
        </div>
      )}
      <div className={cn("px-(--card-spacing)", !compact && "border-t pt-3")}>
        <p className="text-caption">Pengiriman selesai</p>
        <dl className="mt-1 grid grid-cols-3 gap-2">
          <Stat label="Hari ini" value={formatNumber(data.today)} />
          <Stat label="Minggu ini" value={formatNumber(weekTotal)} />
          <Stat label="Bulan ini" value={formatNumber(data.month)} />
        </dl>
      </div>
      {compact ? null : (
        <ol aria-label="Pengiriman selesai per hari minggu ini" className="grid h-16 grid-cols-7 items-end gap-1.5 px-(--card-spacing)">
          {data.week.map((d, i) => (
            <li key={d.date} className="flex h-full flex-col items-center justify-end gap-1" title={`${HARI[i]}: ${d.count} pengiriman`}>
              <span aria-hidden className={cn("w-full max-w-7 rounded-sm", d.count > 0 ? "bg-chart-1" : "bg-muted", d.today && "ring-2 ring-chart-1/40 ring-offset-1 ring-offset-background")} style={{ height: `${d.count > 0 ? 12 + (d.count / max) * 60 : 8}%` }} />
              <span className={cn("text-caption", d.today && "font-medium text-foreground")}>{HARI[i]}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-col gap-2 border-t px-(--card-spacing) pt-3">
        <dl className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
          <Stat label="Liter bulan ini" value={formatLiter(data.litersMonth)} />
          <Stat label="Total liter" value={formatLiter(data.litersTotal)} />
        </dl>
        <p className="text-caption">Melayani {formatNumber(data.clients)} client.</p>
      </div>
    </Card>
  );
}
