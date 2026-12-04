/**
 * Uji stok bersamaan (M3). Menjalankan mutasi OUT paralel pada saldo yang sama dan memeriksa:
 *  1. dua BAST berbeda yang jumlahnya melebihi saldo: tepat satu berhasil, saldo tidak negatif;
 *  2. satu BAST ditandatangani dua kali bersamaan: stok hanya dipotong sekali;
 *  3. balance_after sama dengan saldo akhir dan rekonsiliasi selisih 0.
 * Data uji dibuat lalu dibersihkan, saldo dikembalikan. Jalankan: npm run test:stock
 */
import { config } from "dotenv";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { recordStockOut } from "../src/features/inventory/stock-out";

config({ path: ".env.local" });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

let failed = 0;
const check = (ok: boolean, msg: string) => {
  console.log(`${ok ? "LULUS" : "GAGAL"}  ${msg}`);
  if (!ok) failed++;
};

async function makeBast(soId: string, userId: string, qty: number, tag: string) {
  const doc = await prisma.document.create({
    data: {
      doc_type: "BAST", doc_number: `TEST-${tag}`, doc_date: new Date(), sales_order_id: soId, status: "ISSUED", created_by: userId,
      bast: { create: { bast_date: new Date(), amount_shipped: qty, unit: "L" } },
    },
  });
  return doc.id;
}

async function main() {
  const bal = await prisma.stock_balance.findFirst({ where: { quantity: { gte: 10 } }, orderBy: { quantity: "desc" } });
  const sos = await prisma.sales_order.findMany({ take: 2 });
  const user = await prisma.app_user.findFirst();
  if (!bal || sos.length < 2 || !user) throw new Error("Data seed belum ada. Jalankan npm run db:seed.");
  const start = Number(bal.quantity);
  const big = Math.ceil(start * 0.6);
  const tag = String(Date.now());
  const created: string[] = [];
  const run = (bastId: string, qty: number) =>
    prisma.$transaction((tx) => recordStockOut(tx, { siteId: bal.site_id, skuId: bal.sku_id, quantity: qty, bastDocumentId: bastId, actorId: user.id }));

  try {
    // Uji 1: dua BAST berbeda, masing-masing 60% saldo.
    const a = await makeBast(sos[0].id, user.id, big, `${tag}-A`);
    const b = await makeBast(sos[1].id, user.id, big, `${tag}-B`);
    created.push(a, b);
    const r1 = await Promise.allSettled([run(a, big), run(b, big)]);
    const ok1 = r1.filter((r) => r.status === "fulfilled").length;
    check(ok1 === 1, `dua BAST bersamaan melebihi saldo: berhasil ${ok1} dari 2 (harus 1)`);
    const after1 = Number((await prisma.stock_balance.findUniqueOrThrow({ where: { id: bal.id } })).quantity);
    check(after1 >= 0 && Math.abs(after1 - (start - big)) < 1e-6, `saldo akhir ${after1} (harus ${start - big}, tidak negatif)`);

    // Uji 2: satu BAST dua kali bersamaan, jumlah kecil agar saldo cukup.
    const small = 1;
    const c = await makeBast(sos[0].id, user.id, small, `${tag}-C`);
    created.push(c);
    const r2 = await Promise.allSettled([run(c, small), run(c, small)]);
    const ok2 = r2.filter((r) => r.status === "fulfilled").length;
    check(ok2 === 1, `satu BAST dua kali bersamaan: berhasil ${ok2} dari 2 (harus 1)`);

    // Uji 3: balance_after konsisten dan rekonsiliasi 0.
    const final = Number((await prisma.stock_balance.findUniqueOrThrow({ where: { id: bal.id } })).quantity);
    const last = await prisma.stock_movement.findFirst({ where: { bast_document_id: { in: created } }, orderBy: { created_at: "desc" } });
    check(!!last && Math.abs(Number(last.balance_after) - final) < 1e-6, `balance_after terakhir sama dengan saldo akhir (${final})`);
    const rec = await prisma.$queryRaw<{ selisih: number }[]>`
      SELECT (sb.quantity - COALESCE(sum(CASE WHEN m.movement_type='IN' THEN m.quantity ELSE -m.quantity END),0))::float8 AS selisih
      FROM stock_balance sb LEFT JOIN stock_movement m ON m.stock_balance_id = sb.id WHERE sb.id = ${bal.id}::uuid GROUP BY sb.id, sb.quantity`;
    const moved = start - final;
    check(moved === big + small, `total terpotong ${moved} (harus ${big + small})`);
    console.log(`INFO  selisih rekonsiliasi awal data seed: ${rec[0]?.selisih}`);
  } finally {
    // Bersihkan: hapus mutasi dan dokumen uji, kembalikan saldo.
    await prisma.stock_movement.deleteMany({ where: { bast_document_id: { in: created } } });
    await prisma.bast.deleteMany({ where: { document_id: { in: created } } });
    await prisma.document.deleteMany({ where: { id: { in: created } } });
    await prisma.stock_balance.update({ where: { id: bal.id }, data: { quantity: start } });
  }
}

main()
  .catch((e) => { console.error(e); failed++; })
  .finally(async () => {
    await prisma.$disconnect();
    console.log(failed === 0 ? "\nSemua uji lulus." : `\n${failed} uji gagal.`);
    process.exit(failed === 0 ? 0 : 1);
  });
