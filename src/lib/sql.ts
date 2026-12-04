import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppException, type Paged } from "@/lib/result";
import { requireRole } from "@/lib/session";
import type { RoleCode, SessionUser } from "@/features/identity/types";

export { Prisma };
export const sql = Prisma.sql;
export const raw = Prisma.raw;

/** Fragmen kolom: timestamptz ke ISO, date ke YYYY-MM-DD, numeric ke number. */
export const TS = (col: string) =>
  Prisma.raw(`to_char(${col} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`);
export const DT = (col: string) => Prisma.raw(`to_char(${col}, 'YYYY-MM-DD')`);
export const NM = (col: string) => Prisma.raw(`${col}::float8`);

export const uuid = (v: string) => Prisma.sql`${v}::uuid`;

/** Eksekusi query mentah dengan tipe baris. */
export async function q<T>(query: Prisma.Sql, tx?: Prisma.TransactionClient): Promise<T[]> {
  return (tx ?? prisma).$queryRaw<T[]>(query);
}

export function pageOf(f?: { page?: number; pageSize?: number }) {
  const pageSize = Math.min(Math.max(f?.pageSize ?? 20, 1), 100);
  const page = Math.max(f?.page ?? 1, 1);
  return { page, pageSize, offset: (page - 1) * pageSize };
}
export const paged = <T>(rows: T[], total: number, p: { page: number; pageSize: number }): Paged<T> => ({
  rows, total, page: p.page, pageSize: p.pageSize,
});

/** Kondisi AND dari daftar fragmen, atau TRUE bila kosong. */
export const where = (conds: Prisma.Sql[]) => (conds.length ? Prisma.join(conds, " AND ") : Prisma.sql`TRUE`);

export const needRole = (...r: RoleCode[]) => requireRole(...r);

export const assertUuid = (v: string, label = "ID") => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) {
    throw new AppException("NOT_FOUND", `${label} tidak valid.`);
  }
};

/** Pembatas data per sesi untuk query yang memiliki alias tabel PO (po) dan SO (so). */
export function poScope(s: SessionUser, poAlias = "po"): Prisma.Sql {
  switch (s.role) {
    case "CLIENT": return Prisma.sql`${raw(poAlias)}.client_id = ${s.clientId}::uuid`;
    case "FOREMAN": return Prisma.sql`${raw(poAlias)}.site_id = ${s.siteId}::uuid`;
    case "MANAGEMENT": return Prisma.sql`TRUE`;
    default: return Prisma.sql`FALSE`;
  }
}
/** Pembatas data SO: Client lewat PO, Foreman lewat site SO, Transportir lewat transporter_id SO. */
export function soScope(s: SessionUser, so = "so", po = "po"): Prisma.Sql {
  switch (s.role) {
    case "CLIENT": return Prisma.sql`${raw(po)}.client_id = ${s.clientId}::uuid`;
    case "FOREMAN": return Prisma.sql`${raw(so)}.site_id = ${s.siteId}::uuid`;
    case "TRANSPORTER": return Prisma.sql`${raw(so)}.transporter_id = ${s.transporterId}::uuid`;
    case "MANAGEMENT": return Prisma.sql`TRUE`;
    case "DRIVER": return Prisma.sql`${raw(so)}.id IN (SELECT sales_order_id FROM shipment WHERE driver_id = ${s.driverId}::uuid)`;
  }
}
