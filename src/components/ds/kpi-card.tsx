import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { MiniBars } from "@/components/ds/mini-bars";
import { Sparkline } from "@/components/ds/sparkline";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type DeltaTone = "good" | "bad" | "warn" | "muted";

type KpiCardProps = {
  label: string;
  /** Ikon kecil di pojok kanan atas, sejajar label. */
  icon?: LucideIcon;
  value: string;
  /** Perubahan atau peringatan di bawah angka, berwarna sesuai arti. */
  delta?: { text: string; tone: DeltaTone; suffix?: string };
  /** Baris konteks di dasar kartu, mis. <>Utilisasi <b>70%</b></>. */
  footer?: ReactNode;
  /** Tombol aksi di dasar kartu (maksimal dua). */
  actions?: ReactNode;
  /** Batang mini di dasar kartu. */
  bars?: number[];
  /** Garis tren mini di dasar kartu, berwarna sesuai `accent`. */
  spark?: number[];
  /** Warna aksen kartu (indeks palet grafik 1 sampai 5). Tanpa ini kartu tetap netral. */
  accent?: 1 | 2 | 3 | 4 | 5;
  /** Versi padat: padding kecil, angka dan perubahan satu baris, footer tanpa jarak ekstra. */
  compact?: boolean;
  className?: string;
};

const DELTA_CLASS: Record<DeltaTone, string> = {
  good: "rounded-full bg-success-bg px-2 py-0.5 text-success-fg",
  bad: "rounded-full bg-danger-bg px-2 py-0.5 text-danger-fg",
  warn: "rounded-full bg-warning-bg px-2 py-0.5 text-warning-fg",
  muted: "text-muted-foreground",
};

/**
 * Kartu KPI statis dengan konteks: angka, perubahan berwarna, lalu satu dari
 * baris konteks, tombol aksi, atau batang mini di dasar kartu.
 * Warna mengikuti arti (baik, buruk, waspada), selalu disertai teks.
 */
export function KpiCard({ label, icon: Icon, value, delta, footer, actions, bars, spark, accent, compact, className }: KpiCardProps) {
  const c = `var(--chart-${accent ?? 1})`;
  return (
    <Card className={cn("relative gap-3 overflow-hidden", compact && "gap-1.5 [--card-spacing:--spacing(3)] sm:[--card-spacing:--spacing(4)] py-3 sm:py-4", c && "tint-card", className)} style={c ? ({ "--tint": c } as React.CSSProperties) : undefined}>
      <div className="flex items-center justify-between gap-2 px-(--card-spacing)">
        <span className="text-sm text-muted-foreground">{label}</span>
        {Icon ? (
          <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", c ? "tint-chip" : "bg-muted", compact && "size-7")}>
            <Icon aria-hidden className={cn("size-4", !c && "text-muted-foreground")} />
          </span>
        ) : null}
      </div>
      <div className={cn("flex flex-col gap-1 px-(--card-spacing)", compact && "flex-row flex-wrap items-baseline gap-x-2 gap-y-0")}>
        <span className={cn("text-kpi truncate", compact && "text-stat")} title={value}>{value}</span>
        {delta ? (
          <p className={cn("flex min-h-6 flex-wrap items-center gap-x-2 text-sm", compact && "min-h-0")}>
            <span className={cn("text-xs font-medium", DELTA_CLASS[delta.tone])}>{delta.text}</span>
            {delta.suffix ? <span className="text-muted-foreground">{delta.suffix}</span> : null}
          </p>
        ) : null}
      </div>
      {actions ? <div className="mt-auto flex flex-wrap gap-2 px-(--card-spacing) pt-2">{actions}</div> : null}
      {footer ? (
        <p className={cn("mt-auto px-(--card-spacing) pt-2 text-sm text-muted-foreground [&_b]:font-medium [&_b]:text-foreground", compact && "pt-0 text-xs")}>{footer}</p>
      ) : null}
      {spark && spark.length > 1 ? <Sparkline values={spark} color={c ?? "var(--muted-foreground)"} className="mt-auto h-10 w-full px-(--card-spacing)" /> : null}
      {bars ? <MiniBars values={bars} className="mt-auto px-(--card-spacing)" /> : null}
    </Card>
  );
}
