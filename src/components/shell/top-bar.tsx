import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/shell/breadcrumbs";
import { MobileNav } from "@/components/shell/mobile-nav";
import type { Role } from "@/components/shell/nav-config";
import { SidebarToggle } from "@/components/shell/sidebar-state";
import { ThemeToggle } from "@/components/shell/theme-toggle";

type TopBarProps = { role: Role; mobileFooter?: ReactNode };

/** Bar atas lengket setinggi 56 px: tombol sidebar, breadcrumb, dan tema. Profil ada di dasar sidebar. */
export function TopBar({ role, mobileFooter }: TopBarProps) {
  return (
    <header className="glass sticky top-0 z-30 flex h-14 items-center gap-2 border-b px-4 sm:gap-3 lg:px-6">
      <MobileNav role={role} footer={mobileFooter} />
      <SidebarToggle />
      <div className="hidden h-5 w-px bg-border lg:block" aria-hidden />
      <Breadcrumbs />
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <ThemeToggle />
      </div>
    </header>
  );
}
