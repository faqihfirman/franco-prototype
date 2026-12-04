import { Clock, Truck, User } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { cn } from "@/lib/utils";

type DriverTab = "pengiriman" | "riwayat" | "akun";

const TABS = [
  { id: "pengiriman", label: "Pengiriman", icon: Truck, href: "/pengiriman" },
  { id: "riwayat", label: "Riwayat", icon: Clock, href: "/riwayat" },
  { id: "akun", label: "Akun", icon: User, href: "/akun" },
] as const;

type DriverShellProps = {
  title: string;
  activeTab: DriverTab;
  /** Aksi utama (Terima, Mulai, Selesai), lebar penuh di atas navigasi */
  primaryAction?: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * Kerangka PWA driver: judul, konten, aksi utama lengket, navigasi bawah 3 item.
 * Bar bawah memakai kaca dan safe-area inset.
 */
export function DriverShell({ title, activeTab, primaryAction, children, className }: DriverShellProps) {
  return (
    <div className={cn("flex min-h-dvh flex-col bg-muted/40", className)}>
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-background px-4 text-h2">{title}<ThemeToggle /></header>
      <div className="flex flex-1 flex-col gap-3 p-4">{children}</div>
      <div className="glass sticky bottom-0 z-30 border-t pb-safe">
        {primaryAction ? <div className="p-3">{primaryAction}</div> : null}
        <nav aria-label="Navigasi driver" className="grid h-14 grid-cols-3 border-t">
          {TABS.map(({ id, label, icon: Icon, href }) => {
            const active = id === activeTab;
            return (
              <Link
                key={id}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center gap-0.5 text-xs",
                  active ? "font-medium text-primary" : "text-muted-foreground",
                )}
              >
                <Icon aria-hidden className="size-5" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
