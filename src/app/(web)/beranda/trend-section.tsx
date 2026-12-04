"use client";

import { useState } from "react";
import { TrendChart } from "@/components/ds/trend-chart";
import type { TrendPoint } from "@/features/reporting/types";
import { formatLiter, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Tren harian dengan pilihan metrik: jumlah order atau volume terkirim. */
export function TrendSection({ points, ordersLabel }: { points: TrendPoint[]; ordersLabel: string }) {
  const [metric, setMetric] = useState<"orders" | "volume">("orders");
  const series = points.map((p) => (metric === "orders" ? { date: p.date, value: p.orders, prev: p.prevOrders } : { date: p.date, value: p.volume, prev: p.prevVolume }));
  const total = series.reduce((a, p) => a + p.value, 0);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Metrik tren" className="grid grid-cols-2 gap-0.5 rounded-lg bg-muted p-1">
          {([["orders", ordersLabel], ["volume", "Volume terkirim"]] as const).map(([id, label]) => (
            <button key={id} role="tab" type="button" aria-selected={metric === id} onClick={() => setMetric(id)}
              className={cn("min-h-9 rounded-md px-3 text-sm transition-colors", metric === id ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}>{label}</button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">Total <b className="font-medium text-foreground tabular-nums">{metric === "orders" ? formatNumber(total) : formatLiter(total)}</b>. Garis putus-putus: periode sebelumnya</p>
      </div>
      <TrendChart title={metric === "orders" ? ordersLabel : "Volume terkirim"} points={series} format={metric === "orders" ? (n) => formatNumber(n) : formatLiter} color={metric === "orders" ? "var(--chart-1)" : "var(--chart-2)"} />
    </div>
  );
}
