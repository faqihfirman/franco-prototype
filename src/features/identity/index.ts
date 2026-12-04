// Kontrak modul identity. Sesi dan RBAC dasar. Fungsi tx dipanggil modul lain.
import { AppException, run, type Result } from "@/lib/result";
import { getSession } from "@/lib/session";
import type { SessionUser } from "./types";

export type { AuditInput, AuditRow, RoleCode, SessionUser } from "./types";
export { HOME_BY_ROLE } from "./types";
export type { LoginState } from "./actions";
export { loginAction, loginWithCredentials, logoutAction } from "./actions";
export { getSession, requireRole } from "@/lib/session";
export { writeAudit, listAudit } from "./audit";

/** Sesi saat ini sebagai Result: 401 bila belum masuk. */
export async function getCurrentUser(): Promise<Result<SessionUser>> {
  return run(async () => {
    const s = await getSession();
    if (!s) throw new AppException("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.");
    return s;
  });
}
