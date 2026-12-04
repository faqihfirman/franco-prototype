import { getStatus, type StatusValue } from "@/lib/status";
import { formatNumber } from "@/lib/format";

/** Warna segmen mengikuti nada status yang sama dengan `StatusBadge`. */
const TONE_VAR: Record<string, string> = {
  neutral: "var(--muted-foreground)",
  info: "var(--info)",
  warning: "var(--warning)",
  success: "var(--success)",
  danger: "var(--danger)",
};
const ORDER = ["SUBMITTED", "VERIFIED", "PROCESSING", "COMPLETED", "CANCELLED"] as const;

/**
 * Komposisi status PO: batang bersegmen dan rincian jumlah serta persen per status.
 * Warna selalu disertai label dan angka.
 */
export function StatusMix({ counts }: { counts: Record<string, number> }) {
  const total = ORDER.reduce((a, k) => a + (counts[k] ?? 0), 0);
  if (total === 0) return <p className="text-sm text-muted-foreground">Belum ada PO pada periode ini.</p>;
  const rows = ORDER.map((k) => {
    const st = getStatus("po", k as StatusValue<"po">);
    return { k, n: counts[k] ?? 0, label: st.label, color: TONE_VAR[st.tone] ?? TONE_VAR.neutral };
  });
  return (
    <div className="flex flex-col gap-4">
      <div role="img" aria-label={`Komposisi status dari ${total} PO`} className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
        {rows.filter((r) => r.n > 0).map((r) => <span key={r.k} style={{ width: `${(r.n / total) * 100}%`, backgroundColor: r.color }} />)}
      </div>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.k} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: r.color }} />{r.label}</span>
            <span className="tabular-nums"><b className="font-medium">{formatNumber(r.n)}</b> <span className="text-caption">({Math.round((r.n / total) * 100)}%)</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
