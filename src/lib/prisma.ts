import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

export type Tx = Prisma.TransactionClient;

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function create() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diisi");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

export const prisma = globalForPrisma.prisma ?? create();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/** Decimal Prisma ke number, null tetap null. */
export const num = (v: { toString(): string } | null | undefined): number =>
  v == null ? 0 : Number(v.toString());
export const numOrNull = (v: { toString(): string } | null | undefined): number | null =>
  v == null ? null : Number(v.toString());
export const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);
export const isoReq = (d: Date): string => d.toISOString();
export const dateOnly = (d: Date): string => d.toISOString().slice(0, 10);
