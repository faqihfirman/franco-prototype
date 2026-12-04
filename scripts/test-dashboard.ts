/**
 * Uji dashboard per peran, black box lewat HTTP ke aplikasi yang sedang jalan. Prasyarat: `npm run dev` dan data seed.
 * Jalankan: npm run test:dashboard
 */
import { config } from "dotenv";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

config({ path: ".env.local" });
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const PASSWORD = process.env.DEMO_PASSWORD ?? "franco123";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
let failed = 0;
const check = (ok: boolean, msg: string) => { console.log(`${ok ? "LULUS" : "GAGAL"}  ${msg}`); if (!ok) failed++; };

async function login(username: string) {
  const jar = new Map<string, string>();
  const absorb = (r: Response) => { for (const c of r.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); jar.set(kv.slice(0, i), kv.slice(i + 1)); } };
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const c = await fetch(`${BASE}/api/auth/csrf`); absorb(c);
  const { csrfToken } = (await c.json()) as { csrfToken: string };
  const r = await fetch(`${BASE}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded", cookie: cookie() }, body: new URLSearchParams({ csrfToken, username: `${username}@franco.com`, password: PASSWORD, json: "true" }) });
  absorb(r);
  return async (path: string) => { const res = await fetch(`${BASE}${path}`, { redirect: "manual", headers: { cookie: cookie() } }); return { status: res.status, text: (await res.text()).replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ") }; };
}
// Baris corong: "<label> [N macet] <jumlah> <persen>%". Penanda macet opsional dan dilewati.
const count = (text: string, label: string) => Number(new RegExp(`${label} (?:\\d+ macet )?(\\d+)`).exec(text)?.[1] ?? NaN);

async function main() {
  const today = (await prisma.$queryRaw<{ d: string }[]>`SELECT to_char((now() AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS d`)[0].d;
  const from = new Date(new Date(`${today}T00:00:00Z`).getTime() - 89 * 86400000).toISOString().slice(0, 10);

  for (const role of ["management", "foreman", "client-a", "client-b", "transporter"]) {
    const get = await login(role);
    const r = await get("/beranda?range=90");
    check(r.status === 200 && !r.text.includes("Data tidak dapat dimuat") && !r.text.includes("Internal Server Error"), `${role}: /beranda memuat tanpa error`);
    check(/Tren harian/.test(r.text) && /(Corong order|Status penugasan)/.test(r.text), `${role}: tren dan corong tampil`);
    for (const rg of ["7", "30", "ytd"]) check((await get(`/beranda?range=${rg}`)).status === 200, `${role}: range=${rg} berjalan`);
  }

  // Angka corong sama dengan hitungan SQL langsung, dalam cakupan sesi.
  const clients = await prisma.client.findMany({ orderBy: { name: "asc" } });
  for (const [user, client] of [["client-a", clients[0]], ["client-b", clients[1]]] as const) {
    const get = await login(user);
    const t = (await get("/beranda?range=90")).text;
    const sql = await prisma.purchase_order.count({ where: { client_id: client.id, status: { not: "CANCELLED" }, po_date: { gte: new Date(from), lte: new Date(today) } } });
    check(count(t, "PO diajukan") === sql, `${user}: corong PO diajukan ${count(t, "PO diajukan")} sama dengan SQL ${sql}`);
    const other = clients.find((c) => c.id !== client.id)!;
    check(!t.includes(other.name), `${user}: tidak memuat nama client lain (${other.name})`);
    // Parameter ?client= milik client lain harus diabaikan.
    const spoof = (await get(`/beranda?range=90&client=${other.id}`)).text;
    check(count(spoof, "PO diajukan") === sql, `${user}: ?client= milik orang lain diabaikan (tetap ${sql})`);
  }
  const mg = await login("management");
  const total = await prisma.purchase_order.count({ where: { status: { not: "CANCELLED" }, po_date: { gte: new Date(from), lte: new Date(today) } } });
  check(count((await mg("/beranda?range=90")).text, "PO diajukan") === total, `management: corong PO diajukan sama dengan SQL ${total}`);
  const site = await prisma.site.findFirstOrThrow({ orderBy: { name: "asc" } });
  const siteTotal = await prisma.purchase_order.count({ where: { site_id: site.id, status: { not: "CANCELLED" }, po_date: { gte: new Date(from), lte: new Date(today) } } });
  check(count((await mg(`/beranda?range=90&site=${site.id}`)).text, "PO diajukan") === siteTotal, `management: filter site ${site.name} sama dengan SQL ${siteTotal}`);

  // Foreman hanya site-nya, filter site dari URL tidak bisa memperluas.
  const fm = await login("foreman");
  const foreman = await prisma.app_user.findFirstOrThrow({ where: { username: "foreman@franco.com" } });
  const fTotal = await prisma.purchase_order.count({ where: { site_id: foreman.site_id!, status: { not: "CANCELLED" }, po_date: { gte: new Date(from), lte: new Date(today) } } });
  const other = await prisma.site.findFirstOrThrow({ where: { id: { not: foreman.site_id! } } });
  check(count((await fm(`/beranda?range=90&site=${other.id}`)).text, "PO diajukan") === fTotal, `foreman: ?site= site lain diabaikan (tetap ${fTotal})`);
}

main().catch((e) => { console.error(e); failed++; }).finally(async () => { await prisma.$disconnect(); console.log(failed === 0 ? "\nSemua uji dashboard lulus." : `\n${failed} uji gagal.`); process.exit(failed === 0 ? 0 : 1); });
