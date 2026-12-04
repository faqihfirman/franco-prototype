"use client";

import { Popover } from "@base-ui/react/popover";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useState } from "react";
import { formatDateShort } from "@/lib/format";
import { cn } from "@/lib/utils";

export type DateRange = { from?: string; to?: string };

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
/** Batas atas rentang: enam bulan setelah tanggal mulai. */
const plusSixMonths = (d: string) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + 6); return x.toISOString().slice(0, 10); };
const todayIso = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const long = (s: string) => formatDateShort(`${s}T00:00:00+07:00`);

type Props = {
  value: DateRange;
  onChange: (r: DateRange) => void;
  label?: string;
  /** Teks di kolom awal dan akhir saat kosong. */
  startPlaceholder?: string;
  endPlaceholder?: string;
  className?: string;
};

type View = { y: number; m: number };
const viewOf = (d: string): View => ({ y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)) - 1 });
const shiftView = (v: View, n: number): View => { const d = new Date(Date.UTC(v.y, v.m + n, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; };

/**
 * Filter interval tanggal dengan dua kolom: Mulai dan Berhenti. Masing-masing membuka satu kalender,
 * jadi muat di ponsel. Filter berlaku begitu keduanya terisi. Tanggal berhenti tidak bisa sebelum mulai
 * dan paling jauh enam bulan setelah mulai.
 * Nilai "YYYY-MM-DD" (WIB), cocok untuk query URL dan filter tabel.
 */
export function DateRangePicker({ value, onChange, label = "Tanggal", startPlaceholder = "Mulai", endPlaceholder = "Berhenti", className }: Props) {
  const today = todayIso();
  const [draft, setDraft] = useState<DateRange>(value);
  // Ikuti nilai dari luar (mis. dihapus atau diatur ulang).
  const [seen, setSeen] = useState(value);
  if (value.from !== seen.from || value.to !== seen.to) { setSeen(value); setDraft(value); }

  function commit(next: DateRange) {
    setDraft(next);
    if (next.from && next.to) onChange(next);
  }
  // Mulai setelah berhenti: berhenti dikosongkan sampai dipilih ulang.
  const pickFrom = (d: string) => commit({ from: d, to: draft.to && draft.to >= d && draft.to <= plusSixMonths(d) ? draft.to : undefined });
  const pickTo = (d: string) => commit({ from: draft.from, to: d });
  const clear = () => { setDraft({}); onChange({}); };

  return (
    <div role="group" aria-label={label} className={cn("flex w-full items-center gap-2", className)}>
      <DateField title={`${label}, mulai`} placeholder={startPlaceholder} value={draft.from} draft={draft} today={today} onPick={pickFrom} />
      <DateField title={`${label}, berhenti`} placeholder={endPlaceholder} value={draft.to} min={draft.from} max={draft.from ? plusSixMonths(draft.from) : undefined} draft={draft} today={today} onPick={pickTo} />
      {draft.from || draft.to ? (
        <button type="button" aria-label={`Hapus ${label}`} onClick={clear} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-input text-muted-foreground hover:bg-muted hover:text-foreground lg:h-8 lg:w-9">
          <X aria-hidden className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

function DateField({ title, placeholder, value, min, max, draft, today, onPick }: { title: string; placeholder: string; value?: string; min?: string; max?: string; draft: DateRange; today: string; onPick: (d: string) => void }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>(() => viewOf(value ?? min ?? today));
  return (
    <Popover.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) setView(viewOf(value ?? min ?? today)); }}>
      <Popover.Trigger aria-label={title} className={cn("flex h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border border-input bg-transparent px-3 text-left text-field outline-none transition-colors hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 lg:h-8", !value && "text-muted-foreground")}>
        <CalendarDays aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate">{value ? long(value) : placeholder}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="start" collisionPadding={12} className="z-[700]">
          <Popover.Popup className="w-[17.5rem] max-w-[calc(100vw-1.5rem)] rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg outline-none">
            <Month title={title} view={view} onShift={(n) => setView(shiftView(view, n))} today={today} draft={draft} selected={value} min={min} max={max} onPick={(d) => { onPick(d); setOpen(false); }} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Month({ title, view, onShift, today, draft, selected, min, max, onPick }: { title: string; view: View; onShift: (n: number) => void; today: string; draft: DateRange; selected?: string; min?: string; max?: string; onPick: (d: string) => void }) {
  const { y, m } = view;
  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => iso(y, m, i + 1))];
  const lo = draft.from, hi = draft.to;
  return (
    <div className="w-[17.5rem] max-w-full">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => onShift(-1)} aria-label={`Bulan sebelumnya, ${title}`} className="grid size-7 place-items-center rounded-md hover:bg-muted"><ChevronLeft aria-hidden className="size-4" /></button>
        <p className="text-sm font-medium" aria-live="polite">{BULAN[m]} {y}</p>
        <button type="button" onClick={() => onShift(1)} aria-label={`Bulan berikutnya, ${title}`} className="grid size-7 place-items-center rounded-md hover:bg-muted"><ChevronRight aria-hidden className="size-4" /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-caption">{HARI.map((h) => <span key={h} className="py-1">{h}</span>)}</div>
      <div className="grid grid-cols-7">
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const edge = d === selected;
          const inside = !!lo && !!hi && d > lo && d < hi;
          const span = !!lo && !!hi && lo !== hi;
          const off = (!!min && d < min) || (!!max && d > max);
          return (
            <button key={d} type="button" disabled={off} onClick={() => onPick(d)} aria-pressed={edge} aria-label={long(d)}
              className={cn("grid h-9 place-items-center text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-35", inside && "bg-chart-1/15", span && d === lo && "rounded-l-full bg-chart-1/15", span && d === hi && "rounded-r-full bg-chart-1/15")}>
              <span className={cn("grid size-8 place-items-center rounded-full tabular-nums transition-colors", !off && "hover:bg-muted", edge && "bg-chart-1 font-medium text-white hover:bg-chart-1", !edge && d === today && "border border-chart-1 text-chart-1")}>{Number(d.slice(8))}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Versi untuk form GET: filter interval plus dua input tersembunyi `from` dan `to`. */
export function DateRangeField({ defaultFrom, defaultTo, label = "Tanggal" }: { defaultFrom?: string; defaultTo?: string; label?: string }) {
  const [r, setR] = useState<DateRange>({ from: defaultFrom || undefined, to: defaultTo || undefined });
  return (
    <>
      <input type="hidden" name="from" value={r.from ?? ""} />
      <input type="hidden" name="to" value={r.to ?? r.from ?? ""} />
      <DateRangePicker label={label} value={r} onChange={setR} />
    </>
  );
}
