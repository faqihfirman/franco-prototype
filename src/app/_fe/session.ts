import { redirect } from "next/navigation";
import { getSession, HOME_BY_ROLE, type RoleCode, type SessionUser } from "@/features/identity";

/** Sesi untuk halaman: ke /login bila belum masuk, ke beranda peran bila peran tidak cocok. */
export async function requireSession(...roles: RoleCode[]): Promise<SessionUser> {
  const s = await getSession();
  if (!s) redirect("/login");
  if (roles.length > 0 && !roles.includes(s.role)) redirect(HOME_BY_ROLE[s.role]);
  return s;
}
