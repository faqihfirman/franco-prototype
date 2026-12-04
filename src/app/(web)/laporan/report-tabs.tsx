import Link from "next/link";
import { cn } from "@/lib/utils";

/** Tab laporan: pencarian PO dan stok. Tab stok hanya untuk Foreman dan Management. */
export function ReportTabs({ active, showStock }: { active: "po" | "stok"; showStock: boolean }) {
  const tabs = [{ id: "po", label: "Pencarian PO", href: "/laporan" }, ...(showStock ? [{ id: "stok", label: "Stok", href: "/laporan/stok" }] : [])];
  return (
    <nav aria-label="Jenis laporan" className="flex gap-1 rounded-lg bg-muted p-1 sm:w-fit">
      {tabs.map((t) => (
        <Link key={t.id} href={t.href} aria-current={active === t.id ? "page" : undefined}
          className={cn("flex min-h-11 items-center rounded-md px-4 lg:min-h-9 text-sm transition-colors", active === t.id ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}>{t.label}</Link>
      ))}
    </nav>
  );
}
