"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DateRangePicker } from "@/components/ds/date-range-picker";
import { cn } from "@/lib/utils";

const OPTIONS = [["30", "30 hari"], ["180", "180 hari"], ["ytd", "Tahun ini"]] as const;

/** Tab periode yang menulis `?range=` ke URL, jadi bisa dibagikan. Parameter lain dipertahankan. */
export function RangeTabs({ value, from, to }: { value: string; from?: string; to?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  function pick(v: string) {
    const next = new URLSearchParams(params.toString());
    next.set("range", v);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }
  function custom(r: { from?: string; to?: string }) {
    if (!r.from) return;
    const next = new URLSearchParams(params.toString());
    next.set("range", "custom");
    next.set("from", r.from);
    next.set("to", r.to ?? r.from);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
    <div role="tablist" aria-label="Periode" className="grid grid-cols-3 gap-0.5 rounded-lg bg-muted p-1 sm:w-fit">
      {OPTIONS.map(([id, label]) => (
        <button key={id} role="tab" type="button" aria-selected={value === id} onClick={() => pick(id)}
          className={cn("flex min-h-9 items-center justify-center rounded-md px-3 text-sm transition-colors", value === id ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}>
          {label}
        </button>
      ))}
    </div>
    <DateRangePicker label="Rentang kustom" value={value === "custom" ? { from, to } : {}} onChange={custom} className="sm:w-80" />
    </div>
  );
}
