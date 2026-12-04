import { cn } from "@/lib/utils";
import type { StatusTone } from "@/lib/status";

const FILL: Record<StatusTone, string> = {
  neutral: "bg-muted-foreground",
  info: "bg-primary",
  warning: "bg-warning",
  success: "bg-success",
  danger: "bg-danger",
};

type MeterBarProps = {
  /** 0 sampai 100 */
  value: number;
  tone?: StatusTone;
  label: string;
  className?: string;
};

/** Bilah progres tipis untuk progres pengiriman dan rasio stok. */
export function MeterBar({ value, tone = "info", label, className }: MeterBarProps) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <div className={cn("h-full rounded-full", FILL[tone])} style={{ width: `${pct}%` }} />
    </div>
  );
}
