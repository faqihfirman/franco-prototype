/**
 * Uji akses RBAC (`.agent/05-workflow.md` bagian 6.4), black box lewat HTTP ke aplikasi yang sedang jalan.
 * Prasyarat: `npm run dev` (atau start) dan data seed. Jalankan: npm run test:rbac
 * BASE_URL boleh diubah, bawaan http://localhost:3000. Password akun demo dibaca dari DEMO_PASSWORD, bawaan sama dengan seeder.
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

class Session {
  private jar = new Map<string, string>();
  private absorb(res: Response) { for (const c of res.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); this.jar.set(kv.slice(0, i), kv.slice(i + 1)); } }
  private get cookie() { return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "); }
  async login(username: string) {
    const csrfRes = await fetch(`${BASE}/api/auth/csrf`); this.absorb(csrfRes);
    const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };
    const res = await fetch(`${BASE}/api/auth/callback/credentials`, {
      method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded", cookie: this.cookie },
      body: new URLSearchParams({ csrfToken, username, password: PASSWORD, json: "true" }),
    });
    this.absorb(res);
    if (![...this.jar.keys()].some((k) => k.includes("session-token"))) throw new Error(`Login ${username} gagal (${res.status})`);
    return this;
  }
  get(path: string, init?: RequestInit) { return fetch(`${BASE}${path}`, { redirect: "manual", ...init, headers: { cookie: this.cookie, ...(init?.headers ?? {}) } }); }
}
const text = async (r: Response) => (await r.text()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

async function main() {
  const [a, f, t, d, m] = await Promise.all(["client-a", "foreman", "transporter", "driver", "management"].map((u) => new Session().login(`${u}@franco.com`)));

  // 1. Client A membuka PO Client B: ditolak.
  const clients = await prisma.client.findMany({ orderBy: { name: "asc" } });
  const [clientA, clientB] = clients;
  const poB = await prisma.purchase_order.findFirstOrThrow({ where: { client_id: clientB.id } });
  const poA = await prisma.purchase_order.findFirstOrThrow({ where: { client_id: clientA.id } });
  const detail = await text(await a.get(`/pesanan/${poB.id}`));
  check(!detail.includes(poB.po_number), `Client A tidak melihat isi PO Client B (${poB.po_number})`);
  check(detail.includes("tidak berhak") || detail.includes("tidak ditemukan"), "Client A mendapat pesan ditolak untuk PO Client B");
  const ownDetail = await text(await a.get(`/pesanan/${poA.id}`));
  check(ownDetail.includes(poA.po_number), "Client A tetap bisa membuka PO miliknya");
  const list = await text(await a.get("/pesanan"));
  const otherPos = await prisma.purchase_order.findMany({ where: { client_id: clientB.id }, select: { po_number: true } });
  check(otherPos.every((p) => !list.includes(p.po_number)), `Daftar PO Client A tidak memuat satu pun dari ${otherPos.length} PO Client B`);
  const csvA = await text(await a.get("/api/v1/reports/po"));
  check(otherPos.every((p) => !csvA.includes(p.po_number)), "Ekspor CSV Client A tidak memuat PO Client B");
  const mdRes = await a.get("/master-data");
  check(mdRes.status >= 300 && mdRes.status < 400, `Client A dialihkan dari /master-data (status ${mdRes.status})`);

  // 2. Foreman site X meminta stok atau LO site Y: ditolak.
  const foreman = await prisma.app_user.findFirstOrThrow({ where: { username: "foreman@franco.com" } });
  const otherBal = await prisma.stock_balance.findFirstOrThrow({ where: { site_id: { not: foreman.site_id! } } });
  const otherSite = await prisma.site.findUniqueOrThrow({ where: { id: otherBal.site_id } });
  const mov = await text(await f.get(`/stok/${otherBal.id}`));
  check(mov.includes("tidak berhak"), `Foreman ditolak melihat mutasi stok site lain (${otherSite.name})`);
  const rep = await text(await f.get("/laporan/stok"));
  check(!rep.includes(otherSite.name), `Laporan stok Foreman tidak memuat site ${otherSite.name}`);
  const otherLo = await prisma.document.findFirst({ where: { doc_type: "LO", sales_order: { site_id: { not: foreman.site_id! } } } });
  if (otherLo) check(!(await text(await f.get("/lo"))).includes(otherLo.doc_number), `Daftar LO Foreman tidak memuat LO site lain (${otherLo.doc_number})`);

  // 3. Transportir 1 meminta pengiriman Transportir 2, driver memanggil endpoint Management: ditolak.
  const tr = await prisma.app_user.findFirstOrThrow({ where: { username: "transporter@franco.com" } });
  const otherSo = await prisma.sales_order.findFirst({ where: { transporter_id: { not: tr.transporter_id! } } });
  check(!!otherSo, "Data uji: ada SO milik transportir lain");
  if (otherSo) {
    const r = await text(await t.get(`/penugasan/${otherSo.id}`));
    check(!r.includes(otherSo.so_number) || r.includes("tidak ditemukan"), `Transportir 1 tidak bisa menugaskan SO Transportir 2 (${otherSo.so_number})`);
  }
  const drvUser = await prisma.app_user.findFirstOrThrow({ where: { username: "driver@franco.com" } });
  const drv = await prisma.driver.findFirstOrThrow({ where: { user_id: drvUser.id } });
  const otherShip = await prisma.shipment.findFirst({ where: { driver_id: { not: drv.id } } });
  check(!!otherShip, "Data uji: ada pengiriman milik driver lain");
  if (otherShip) {
    const r = await text(await d.get(`/pengiriman/${otherShip.id}`));
    check(r.includes("tidak ditemukan") || r.includes("tidak berhak"), "Driver ditolak membuka pengiriman driver lain");
    const loc = await d.get(`/api/v1/shipments/${otherShip.id}/location`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ latitude: -6.9, longitude: 107.6 }) });
    check(loc.status === 403 || loc.status === 409, `Driver ditolak mengirim lokasi untuk pengiriman lain (status ${loc.status})`);
  }
  const fleetDriver = await d.get("/api/v1/fleet");
  check(fleetDriver.status === 403, `Driver ditolak memanggil endpoint Management /api/v1/fleet (status ${fleetDriver.status})`);
  const fleetMgmt = await m.get("/api/v1/fleet");
  check(fleetMgmt.status === 200, "Management boleh memanggil /api/v1/fleet");
  const fleetNo = await fetch(`${BASE}/api/v1/fleet`);
  check(fleetNo.status === 401, `Tanpa login /api/v1/fleet menjawab 401 (status ${fleetNo.status})`);

  // 4. BAST SIGNED tanpa provider_ref harus kosong.
  const bad = await prisma.signature.count({ where: { status: "SIGNED", provider_ref: null } });
  check(bad === 0, `Tanda tangan SIGNED tanpa provider_ref: ${bad} (harus 0)`);
}

main()
  .catch((e) => { console.error(e); failed++; })
  .finally(async () => { await prisma.$disconnect(); console.log(failed === 0 ? "\nSemua uji akses lulus." : `\n${failed} uji gagal.`); process.exit(failed === 0 ? 0 : 1); });
