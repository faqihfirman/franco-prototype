import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import type { Role } from "@/components/shell/nav-config";
import { getSession, HOME_BY_ROLE } from "@/features/identity";
import { logoutAction } from "@/features/identity/actions";

export default async function WebLayout({ children }: { children: ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.role === "DRIVER") redirect(HOME_BY_ROLE.DRIVER);
  return (
    <AppShell role={s.role as Role} userName={s.name} logoutAction={logoutAction}>
      {children}
    </AppShell>
  );
}
