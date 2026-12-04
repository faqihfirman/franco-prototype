import { auth } from "@/lib/auth";
import { AppException } from "@/lib/result";
import type { RoleCode, SessionUser } from "@/features/identity/types";

type Claims = Partial<SessionUser>;

/** Sesi server saat ini, null bila belum masuk. Satu-satunya sumber client, site, transportir. */
export async function getSession(): Promise<SessionUser | null> {
  const s = (await auth()) as unknown as { claims?: Claims } | null;
  const c = s?.claims;
  if (!c?.userId || !c.role) return null;
  return {
    userId: c.userId,
    name: c.name ?? "",
    username: c.username ?? "",
    role: c.role,
    clientId: c.clientId ?? null,
    siteId: c.siteId ?? null,
    transporterId: c.transporterId ?? null,
    driverId: c.driverId ?? null,
  };
}

/** Mengembalikan sesi bila peran cocok, kalau tidak melempar AppException (401 atau 403). */
export async function requireRole(...roles: RoleCode[]): Promise<SessionUser> {
  const s = await getSession();
  if (!s) throw new AppException("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.");
  if (roles.length > 0 && !roles.includes(s.role)) {
    throw new AppException("FORBIDDEN", "Peran Anda tidak diizinkan untuk aksi ini.");
  }
  return s;
}
