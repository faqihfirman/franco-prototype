import type { ReactNode } from "react";
import { BrandLogo } from "@/components/shell/brand-logo";
import type { Role } from "@/components/shell/nav-config";
import { SidebarProfile } from "@/components/shell/sidebar-profile";
import { SidebarNav } from "@/components/shell/sidebar-nav";
import { SidebarAside, SidebarProvider } from "@/components/shell/sidebar-state";
import { TopBar } from "@/components/shell/top-bar";

type AppShellProps = {
  role: Role;
  activeHref?: string;
  logoutAction?: () => Promise<void>;
  userName: string;
  scope?: string;
  children: ReactNode;
};

/**
 * Kerangka web: sidebar 256 px di lg ke atas, drawer Sheet di bawah lg, top bar lengket 56 px.
 * Jangan menaruh elemen fixed atau sticky di dalam induk yang memakai transform, filter,
 * atau backdrop-filter, karena induk itu menjadi acuan posisi.
 */
export function AppShell({ role, userName, scope, logoutAction, children }: AppShellProps) {
  return (
    <SidebarProvider>
    <div className="flex min-h-dvh">
      <SidebarAside>
        <BrandLogo className="px-2" />
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1"><SidebarNav role={role} /></div>
        <SidebarProfile role={role} userName={userName} scope={scope} logoutAction={logoutAction} />
      </SidebarAside>
      <div className="min-w-0 flex-1">
        <TopBar role={role} mobileFooter={<SidebarProfile role={role} userName={userName} scope={scope} logoutAction={logoutAction} />} />
        <main className="flex w-full flex-col gap-6 p-4 sm:gap-8 sm:p-6">
          {children}
        </main>
      </div>
    </div>
    </SidebarProvider>
  );
}
