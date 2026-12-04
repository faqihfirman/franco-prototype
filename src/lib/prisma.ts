import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

export type Tx = Prisma.TransactionClient;

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function create() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diisi");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

/** Klien dibuat saat pertama dipakai, bukan saat modul dimuat, supaya `next build` tidak butuh basis data. */
function client(): PrismaClient {
  const c = (globalForPrisma.prisma ??= create());
  return c;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_t, prop) {
    const c = client();
    const v = (c as unknown as Record<string | symbol, unknown>)[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(c) : v;
  },
});

/** Decimal Prisma ke number, null tetap null. */
export const num = (v: { toString(): string } | null | undefined): number =>
  v == null ? 0 : Number(v.toString());
export const numOrNull = (v: { toString(): string } | null | undefined): number | null =>
  v == null ? null : Number(v.toString());
export const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);
export const isoReq = (d: Date): string => d.toISOString();
export const dateOnly = (d: Date): string => d.toISOString().slice(0, 10);
