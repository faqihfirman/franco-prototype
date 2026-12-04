import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ROLE_LABEL, type Role } from "@/components/shell/nav-config";

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

/** Profil pengguna di dasar sidebar: avatar, nama, peran, dan tombol keluar. */
export function SidebarProfile({ role, userName, scope, logoutAction }: { role: Role; userName: string; scope?: string; logoutAction?: () => Promise<void> }) {
  return (
    <div className="flex shrink-0 items-center gap-3 border-t pt-4">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-medium">{initials(userName)}</span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-medium">{userName}</p>
        <p className="truncate text-caption">{ROLE_LABEL[role]}{scope ? `, ${scope}` : ""}</p>
      </div>
      {logoutAction ? (
        <form action={logoutAction}>
          <Button type="submit" variant="ghost" size="icon" className="text-danger hover:bg-danger-bg hover:text-danger" aria-label="Keluar" title="Keluar"><LogOut aria-hidden /></Button>
        </form>
      ) : null}
    </div>
  );
}
