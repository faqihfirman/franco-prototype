"use client";

import { ChevronLeft, ChevronRight, Clock, MapPin, Package } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DateRangePicker, type DateRange } from "@/components/ds/date-range-picker";
import { EmptyState } from "@/components/ds/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDateLong, formatLiter, formatNumber, formatTime } from "@/lib/format";

export type HistoryRow = { id: string; soNumber: string; skuName: string; quantity: number; siteName: string; destination: string | null; clientName: string; endedAt: string };

/** Tanggal WIB "YYYY-MM-DD" dari waktu ISO. */
const wibDay = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 10);

/** Satu halaman memuat paling banyak 7 hari. */
const DAYS_PER_PAGE = 7;

/** Riwayat per hari dengan filter rentang tanggal lewat kalender dan halaman 7 hari. */
export function RiwayatList({ rows, today }: { rows: HistoryRow[]; today: string }) {
  const [range, setRange] = useState<DateRange>({});
  const [page, setPage] = useState(1);
  const yesterday = today ? new Date(new Date(`${today}T00:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10) : "";
  const groups = useMemo(() => {
    const g = new Map<string, HistoryRow[]>();
    for (const r of [...rows].sort((a, b) => b.endedAt.localeCompare(a.endedAt))) {
      const k = wibDay(r.endedAt);
      if (range.from && (k < range.from || k > (range.to ?? range.from))) continue;
      g.set(k, [...(g.get(k) ?? []), r]);
    }
    return [...g];
  }, [rows, range]);
  const total = groups.reduce((a, [, l]) => a + l.length, 0);
  const pages = Math.max(1, Math.ceil(groups.length / DAYS_PER_PAGE));
  const current = Math.min(page, pages);
  const visible = groups.slice((current - 1) * DAYS_PER_PAGE, current * DAYS_PER_PAGE);

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <DateRangePicker label="Rentang tanggal" value={range} onChange={(r) => { setRange(r); setPage(1); }} />
        {range.from ? <p className="px-1 text-caption">{formatNumber(total)} pengiriman pada rentang ini.</p> : null}
      </div>
      {groups.length === 0 ? (
        <EmptyState icon={Clock} title={range.from ? "Tidak ada pengiriman" : "Belum ada riwayat"} description={range.from ? "Tidak ada pengiriman selesai pada rentang tanggal ini." : "Pengiriman yang selesai muncul di sini."} />
      ) : visible.map(([day, list]) => (
        <section key={day} aria-label={day} className="flex flex-col gap-2">
          <header className="flex items-baseline justify-between px-1 pt-2">
            <h2 className="text-sm font-medium">{day === today ? "Hari ini" : day === yesterday ? "Kemarin" : formatDateLong(`${day}T00:00:00+07:00`)}</h2>
            <p className="text-caption">{formatNumber(list.length)} pengiriman, {formatLiter(list.reduce((a, r) => a + r.quantity, 0))}</p>
          </header>
          {list.map((r) => (
            <Link key={r.id} href={`/pengiriman/${r.id}`} className="block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <Card className="gap-2 p-4">
                <div className="flex items-center justify-between gap-2"><span className="text-h2">{r.soNumber}</span><span className="text-caption tabular-nums">Selesai {formatTime(r.endedAt)}</span></div>
                <p className="flex items-center gap-2 text-sm"><Package aria-hidden className="size-4 shrink-0 text-muted-foreground" />{r.skuName}, {formatLiter(r.quantity)}</p>
                <p className="flex items-start gap-2 text-caption"><MapPin aria-hidden className="mt-0.5 size-4 shrink-0" /><span>{r.siteName} ke {r.destination ?? r.clientName}</span></p>
              </Card>
            </Link>
          ))}
        </section>
      ))}
      {pages > 1 ? (
        <nav aria-label="Halaman riwayat" className="flex items-center justify-between gap-2 pt-1">
          <Button variant="outline" size="sm" disabled={current === 1} onClick={() => { setPage(current - 1); window.scrollTo({ top: 0 }); }}><ChevronLeft aria-hidden />Sebelumnya</Button>
          <p className="text-caption tabular-nums">Halaman {current} dari {pages}</p>
          <Button variant="outline" size="sm" disabled={current === pages} onClick={() => { setPage(current + 1); window.scrollTo({ top: 0 }); }}>Berikutnya<ChevronRight aria-hidden /></Button>
        </nav>
      ) : null}
    </>
  );
}
