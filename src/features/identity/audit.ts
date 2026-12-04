import { prisma, type Tx, isoReq } from "@/lib/prisma";
import { AppException } from "@/lib/result";
import { getSession } from "@/lib/session";
import type { AuditInput, AuditRow } from "./types";

/** Menulis audit_log. Dipanggil di dalam transaksi yang sama dengan perubahan status. */
export async function writeAudit(tx: Tx, a: AuditInput): Promise<void> {
  await tx.audit_log.create({
    data: {
      entity_type: a.entityType,
      entity_id: a.entityId,
      from_status: a.fromStatus,
      to_status: a.toStatus,
      actor_id: a.actorId,
      note: a.note ?? null,
    },
  });
}

/** Riwayat audit satu entitas. Hanya login. */
export async function listAudit(entityType: string, entityId: string): Promise<AuditRow[]> {
  if (!(await getSession())) throw new AppException("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.");
  const rows = await prisma.audit_log.findMany({
    where: { entity_type: entityType, entity_id: entityId },
    orderBy: { created_at: "asc" },
    include: { app_user: { select: { name: true } } },
  });
  return rows.map((r) => ({
    id: r.id, entityType: r.entity_type, entityId: r.entity_id, fromStatus: r.from_status,
    toStatus: r.to_status, actorName: r.app_user.name, note: r.note, createdAt: isoReq(r.created_at),
  }));
}
