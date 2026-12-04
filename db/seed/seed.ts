/**
 * Seed deterministik Franco. Aman dijalankan ulang: truncate semua tabel lalu isi ulang.
 * Jalankan: npm run db:seed. Password semua akun demo: franco123.
 */
import { createHash } from "node:crypto";
import { config } from "dotenv";
import bcrypt from "bcryptjs";
import { Client } from "pg";

config({ path: ".env.local" });

type Row = Record<string, unknown>;
const rows: Record<string, Row[]> = {};
const add = (table: string, r: Row) => {
  (rows[table] ??= []).push(r);
  return r;
};

function uid(kind: string, n: number | string): string {
  const h = createHash("md5").update(`${kind}:${n}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}
const pad = (n: number, w = 4) => String(n).padStart(w, "0");
const day = (base: string, plus: number) => {
  const d = new Date(`${base}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + plus);
  return d.toISOString().slice(0, 10);
};
const at = (date: string, hour: number, min = 0) => `${date}T${pad(hour, 2)}:${pad(min, 2)}:00+00:00`;

// ---------- Master ----------
const ROLES = [
  ["CLIENT", "Client"], ["FOREMAN", "Foreman"], ["MANAGEMENT", "Management"],
  ["TRANSPORTER", "Transportir"], ["DRIVER", "Driver"],
];
ROLES.forEach(([code, name]) => add("role", { id: uid("role", code), code, name }));

const REGION = { jabar: uid("region", 1), dki: uid("region", 2) };
add("region", { id: REGION.jabar, name: "Jawa Barat" });
add("region", { id: REGION.dki, name: "DKI Jakarta" });

const CLIENT = { A: uid("client", "A"), B: uid("client", "B") };
add("client", { id: CLIENT.A, name: "PT Nusantara Energi (Client A)" });
add("client", { id: CLIENT.B, name: "PT Sentosa Bahari (Client B)" });

const BRANCHES = [
  { c: "A", name: "Cabang Cirebon", addr: "Jl. Tuparev No. 21, Cirebon", lat: -6.732, lng: 108.5523, region: REGION.jabar },
  { c: "A", name: "Cabang Bandung Timur", addr: "Jl. Soekarno Hatta No. 410, Bandung", lat: -6.9147, lng: 107.6987, region: REGION.jabar },
  { c: "B", name: "Cabang Indramayu", addr: "Jl. Jenderal Sudirman No. 8, Indramayu", lat: -6.3264, lng: 108.32, region: REGION.jabar },
  { c: "B", name: "Cabang Cirebon Kota", addr: "Jl. Cipto Mangunkusumo No. 5, Cirebon", lat: -6.7063, lng: 108.557, region: REGION.jabar },
].map((b, i) => ({ ...b, id: uid("branch", i) }));
BRANCHES.forEach((b) =>
  add("client_branch", {
    id: b.id, client_id: CLIENT[b.c as "A" | "B"], region_id: b.region, name: b.name, business_model: "Industri",
    address: b.addr, email: `${b.name.toLowerCase().replace(/\s+/g, ".")}@demo.local`, phone: "0222000000",
    latitude: b.lat, longitude: b.lng,
  }),
);

const SITES = [
  { code: "DPT-BDG", name: "Depot Bandung", type: "DEPOT", region: REGION.jabar, lat: -6.9175, lng: 107.6191, addr: "Jl. Soekarno Hatta, Bandung" },
  { code: "TRM-CRB", name: "Terminal Cirebon", type: "TERMINAL", region: REGION.jabar, lat: -6.7063, lng: 108.557, addr: "Jl. Pelabuhan, Cirebon" },
  { code: "BDR-SHIA", name: "Bandara Depot", type: "AIRPORT_DEPOT", region: REGION.dki, lat: -6.1256, lng: 106.6559, addr: "Bandara Soekarno-Hatta, Tangerang" },
].map((s, i) => ({ ...s, id: uid("site", i) }));
SITES.forEach((s) =>
  add("site", { id: s.id, region_id: s.region, code: s.code, name: s.name, site_type: s.type, address: s.addr, latitude: s.lat, longitude: s.lng }),
);

const SKUS = [
  { code: "PERTALITE", name: "Pertalite", cat: "BBM", unit: "Liter", min: 8000, cap: 120000, open: 60000 },
  { code: "PERTAMAX", name: "Pertamax", cat: "BBM", unit: "Liter", min: 8000, cap: 100000, open: 50000 },
  { code: "SOLAR", name: "Solar", cat: "BBM", unit: "Liter", min: 10000, cap: 150000, open: 70000 },
  { code: "AVTUR", name: "Avtur", cat: "AVTUR", unit: "Liter", min: 15000, cap: 200000, open: 60000 },
  { code: "DEXLITE", name: "Dexlite", cat: "BBM", unit: "Liter", min: 5000, cap: 80000, open: 30000 },
  { code: "PERTAMAX-TURBO", name: "Pertamax Turbo", cat: "BBM", unit: "Liter", min: 3000, cap: 50000, open: 20000 },
  { code: "PEL-MESIN", name: "Pelumas Mesin SAE 10W-40", cat: "PELUMAS", unit: "Liter", min: 1000, cap: 20000, open: 6000 },
  { code: "PEL-GEAR", name: "Pelumas Gardan SAE 90", cat: "PELUMAS", unit: "Liter", min: 1000, cap: 20000, open: 5000 },
].map((s, i) => ({ ...s, id: uid("sku", i) }));
SKUS.forEach((s) => add("sku", { id: s.id, code: s.code, name: s.name, category: s.cat, unit: s.unit }));

// Harga: Pertalite naik 1 Oktober 2026 (harga berlaku pada po_date).
const BASE_PRICE = [0, 12100, 6800, 13500, 13200, 14000, 38000, 42000];
const priceAt = (skuIdx: number, date: string) => (skuIdx === 0 ? (date < "2026-10-01" ? 10000 : 10200) : BASE_PRICE[skuIdx]);
const priceId = (skuIdx: number, date: string) => uid("price", `${skuIdx}${skuIdx === 0 && date >= "2026-10-01" ? "b" : "a"}`);
SKUS.forEach((s, i) => {
  if (i === 0) {
    add("price", { id: priceId(0, "2026-01-01"), sku_id: s.id, price: 10000, valid_from: "2026-01-01", valid_until: "2026-09-30" });
    add("price", { id: priceId(0, "2026-10-01"), sku_id: s.id, price: 10200, valid_from: "2026-10-01", valid_until: null });
  } else add("price", { id: priceId(i, "2026-01-01"), sku_id: s.id, price: BASE_PRICE[i], valid_from: "2026-01-01", valid_until: null });
});

const TRANSPORTERS = [
  { name: "PT Trans Nusa Logistik", addr: "Jl. Raya Cibiru No. 12, Bandung" },
  { name: "PT Angkut Jaya Mandiri", addr: "Jl. Perintis Kemerdekaan No. 3, Cirebon" },
].map((t, i) => ({ ...t, id: uid("transporter", i) }));
TRANSPORTERS.forEach((t) =>
  add("transporter", { id: t.id, name: t.name, address: t.addr, email: "ops@" + t.name.split(" ")[1].toLowerCase() + ".demo", phone: "0227000000" }),
);

const OAT_BASE = [250, 290, 240, 420, 260, 300, 600, 620];
SITES.forEach((s, si) =>
  SKUS.forEach((k, ki) =>
    TRANSPORTERS.forEach((t, ti) =>
      add("oat_price", {
        id: uid("oat", `${si}-${ki}-${ti}`), site_id: s.id, sku_id: k.id, transporter_id: t.id,
        price: OAT_BASE[ki] + ti * 15 + si * 10, valid_from: "2026-01-01", valid_until: null,
      }),
    ),
  ),
);
const oatPriceOf = (si: number, ki: number, ti: number) => OAT_BASE[ki] + ti * 15 + si * 10;

// ---------- Pengguna ----------
const PASSWORD_HASH = bcrypt.hashSync("franco123", 10);
const roleId = (c: string) => uid("role", c);
const U = {
  clientA: uid("user", "client-a"), clientB: uid("user", "client-b"), foreman: uid("user", "foreman"),
  mgmt: uid("user", "management"), transporter: uid("user", "transporter"), driver: uid("user", "driver"),
};
const USERS = [
  { id: U.clientA, role: "CLIENT", name: "Client A", username: "client-a@franco.com", client_id: CLIENT.A },
  { id: U.clientB, role: "CLIENT", name: "Client B", username: "client-b@franco.com", client_id: CLIENT.B },
  { id: U.foreman, role: "FOREMAN", name: "Foreman Bandung", username: "foreman@franco.com", site_id: SITES[0].id },
  { id: U.mgmt, role: "MANAGEMENT", name: "Management Franco", username: "management@franco.com" },
  { id: U.transporter, role: "TRANSPORTER", name: "Admin Transportir", username: "transporter@franco.com", transporter_id: TRANSPORTERS[0].id },
  { id: U.driver, role: "DRIVER", name: "Budi Santoso", username: "driver@franco.com" },
];
USERS.forEach((u) =>
  add("app_user", {
    id: u.id, role_id: roleId(u.role), client_id: u.client_id ?? null, site_id: u.site_id ?? null,
    transporter_id: u.transporter_id ?? null, name: u.name, username: u.username, password_hash: PASSWORD_HASH, is_active: true,
  }),
);
const clientUser = (c: "A" | "B") => (c === "A" ? U.clientA : U.clientB);

const VEHICLES = [
  { plate: "D 8821 FX", type: "Tangki 16 KL", cap: 16000, t: 0 }, { plate: "D 8934 FZ", type: "Tangki 8 KL", cap: 8000, t: 0 },
  { plate: "E 9102 BA", type: "Tangki 16 KL", cap: 16000, t: 1 }, { plate: "E 9210 BC", type: "Tangki 24 KL", cap: 24000, t: 1 },
].map((v, i) => ({ ...v, id: uid("vehicle", i) }));
VEHICLES.forEach((v) =>
  add("vehicle", { id: v.id, transporter_id: TRANSPORTERS[v.t].id, plate_number: v.plate, vehicle_type: v.type, capacity_liter: v.cap }),
);
const DRIVERS = [
  { name: "Budi Santoso", t: 0, user: U.driver }, { name: "Agus Prasetyo", t: 0, user: null }, { name: "Dedi Kurniawan", t: 1, user: null },
].map((d, i) => ({ ...d, id: uid("driver", i) }));
DRIVERS.forEach((d) =>
  add("driver", { id: d.id, transporter_id: TRANSPORTERS[d.t].id, user_id: d.user, name: d.name, phone: "08120000000" + d.t }),
);

// ---------- Pesanan ----------
type SoSpec = { items: number[]; stage: number };
type PoSpec = { c: "A" | "B"; br: number; site: number; status: string; items: [number, number][]; sos?: SoSpec[]; manual?: boolean; date?: string; bulk?: boolean };
// Tahap SO: 0 CREATED, 1 LO, 2 LO+SPP+DO, 3 ASSIGNED, 4 ACCEPTED, 5 STARTED, 6 BAST PENDING (OCR sukses),
// 7 BAST PENDING (OCR gagal 3x), 8 BAST SIGNED (SO COMPLETED, stok keluar)
const POS: PoSpec[] = [
  { c: "A", br: 0, site: 0, status: "SUBMITTED", items: [[0, 10000]] },
  { c: "B", br: 3, site: 1, status: "SUBMITTED", items: [[2, 8000], [1, 5000]] },
  { c: "A", br: 1, site: 0, status: "SUBMITTED", items: [[1, 6000]], manual: true },
  { c: "B", br: 2, site: 1, status: "CANCELLED", items: [[0, 4000]] },
  { c: "A", br: 0, site: 0, status: "CANCELLED", items: [[2, 3000]] },
  { c: "A", br: 1, site: 0, status: "VERIFIED", items: [[2, 12000]] },
  { c: "B", br: 3, site: 2, status: "VERIFIED", items: [[3, 20000]] },
  { c: "B", br: 2, site: 1, status: "VERIFIED", items: [[1, 7000]] },
  { c: "A", br: 0, site: 0, status: "PROCESSING", items: [[0, 10000], [1, 5000]], sos: [{ items: [0], stage: 1 }, { items: [1], stage: 0 }] },
  { c: "B", br: 3, site: 0, status: "PROCESSING", items: [[3, 8000]], sos: [{ items: [0], stage: 2 }] },
  { c: "A", br: 1, site: 0, status: "PROCESSING", items: [[2, 9000]], sos: [{ items: [0], stage: 3 }] },
  { c: "B", br: 2, site: 1, status: "PROCESSING", items: [[0, 6000]], sos: [{ items: [0], stage: 4 }] },
  { c: "A", br: 0, site: 0, status: "PROCESSING", items: [[1, 5000]], sos: [{ items: [0], stage: 5 }] },
  { c: "B", br: 3, site: 1, status: "PROCESSING", items: [[2, 7000]], sos: [{ items: [0], stage: 6 }] },
  { c: "A", br: 0, site: 0, status: "PROCESSING", items: [[0, 4000], [2, 6000]], sos: [{ items: [0], stage: 7 }, { items: [1], stage: 0 }] },
  { c: "A", br: 0, site: 0, status: "COMPLETED", items: [[0, 12000]], sos: [{ items: [0], stage: 8 }] },
  { c: "B", br: 3, site: 1, status: "COMPLETED", items: [[2, 10000]], sos: [{ items: [0], stage: 8 }] },
  { c: "A", br: 1, site: 0, status: "COMPLETED", items: [[1, 8000]], sos: [{ items: [0], stage: 8 }] },
  { c: "B", br: 2, site: 1, status: "COMPLETED", items: [[0, 5000]], sos: [{ items: [0], stage: 8 }] },
];


// ---------- Data massal agar tren harian berfluktuasi ----------
// Deterministik (PRNG bersemi tetap). Jumlah PO per hari mengikuti pola mingguan, tren naik, dan gelombang.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const TODAY = "2026-12-04";
const ageOf = (d: string) => Math.round((Date.parse(`${TODAY}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86400000);
const SITE_SKUS: number[][] = [[0, 0, 1, 2, 4, 5, 6, 7], [2, 2, 0, 1, 4], [3, 3, 3, 2]];
const QTY_BBM = [4000, 5000, 6000, 8000, 8000, 10000, 12000, 16000];
function bulkSpecs(): PoSpec[] {
  const r = rng(20261204);
  const out: PoSpec[] = [];
  const START = "2026-09-05";
  const DAYS = ageOf(START);
  for (let k = 0; k <= DAYS - 1; k++) {
    const date = day(START, k);
    const age = ageOf(date);
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    const week = [0.3, 1.35, 1.15, 1.0, 1.1, 1.2, 0.55][dow];
    const growth = 0.75 + (k / DAYS) * 0.7;
    const wave = 1 + 0.45 * Math.sin(k / 5.5) + 0.25 * Math.sin(k / 2.3 + 1);
    const burst = r() < 0.07 ? 2.6 : r() < 0.1 ? 0.15 : 1;
    const n = Math.max(0, Math.min(11, Math.round(2.4 * week * growth * wave * burst * (0.5 + r()))));
    for (let j = 0; j < n; j++) {
      const c = (r() < 0.55 ? "A" : "B") as "A" | "B";
      const site = r() < 0.5 ? 0 : r() < 0.72 ? 1 : 2;
      const pool = SITE_SKUS[site];
      const nItems = r() < 0.28 ? 2 : 1;
      const picked: number[] = [];
      while (picked.length < nItems) {
        const ki = pool[Math.floor(r() * pool.length)];
        if (!picked.includes(ki)) picked.push(ki);
        if (pool.length < 2) break;
      }
      const items = picked.map((ki): [number, number] => [
        ki,
        ki === 3 ? [16000, 24000, 32000][Math.floor(r() * 3)] : ki >= 6 ? [1000, 1500, 2000][Math.floor(r() * 3)] : QTY_BBM[Math.floor(r() * QTY_BBM.length)],
      ]);
      const v = r();
      let status: string;
      let stages: number[] | null = null;
      if (age >= 7) {
        if (v < 0.06) status = "CANCELLED";
        else if (v < 0.965) { status = "COMPLETED"; stages = items.map(() => 8); }
        else { status = "PROCESSING"; stages = items.map(() => (r() < 0.5 ? 6 : 3)); }
      } else if (age >= 5) { status = "PROCESSING"; stages = items.map(() => (r() < 0.5 ? 5 : 6)); }
      else if (age >= 3) { status = "PROCESSING"; stages = items.map(() => 2 + Math.floor(r() * 3)); }
      else if (age === 2) { if (v < 0.35) status = "VERIFIED"; else { status = "PROCESSING"; stages = items.map(() => Math.floor(r() * 2)); } }
      else if (age === 1) status = v < 0.5 ? "SUBMITTED" : "VERIFIED";
      else status = "SUBMITTED";
      out.push({
        c, br: Math.floor(r() * 2), site, status, items, date, bulk: true, manual: r() < 0.08,
        sos: stages ? stages.map((stage, i) => ({ items: [i], stage })) : undefined,
      });
    }
  }
  return out;
}
POS.push(...bulkSpecs());

const audit = (type: string, id: string, from: string | null, to: string, actor: string, ts: string, note: string | null = null) =>
  add("audit_log", { id: uid("audit", `${type}${id}${to}${ts}`), entity_type: type, entity_id: id, from_status: from, to_status: to, actor_id: actor, note, created_at: ts });

const branchesOf = (c: "A" | "B") => BRANCHES.filter((b) => b.c === c);
const balanceKey = (si: number, ki: number) => `${si}-${ki}`;
const balanceId = (si: number, ki: number) => uid("balance", balanceKey(si, ki));
const running: Record<string, number> = {};
SITES.forEach((_, si) => SKUS.forEach((k, ki) => (running[balanceKey(si, ki)] = si === 0 && ki === 3 ? 20000 : k.open)));
const opening: Record<string, number> = { ...running };
type Out = { key: string; qty: number; bastId: string; ts: string; by: string };
const outs: Out[] = [];
const completedSos: { so: string; client: "A" | "B"; ti: number; qty: number; unitPrice: number; oat: number; po: string; ts: string }[] = [];

let soSeq = 0, loSeq = 0, sppSeq = 0, doSeq = 0, bastSeq = 0, fileSeq = 0;

// Titik jejak GPS sepanjang rute Jawa Barat. Tengah rute diberi simpangan agar tidak lurus.
function route(from: [number, number], to: [number, number], n: number, frac: number) {
  const mid: [number, number] = [(from[0] + to[0]) / 2 + 0.03, (from[1] + to[1]) / 2 - 0.02];
  const pts: [number, number][] = [];
  const total = Math.max(2, Math.round(n * frac));
  for (let i = 0; i < total; i++) {
    const t = (i / (n - 1)) * 1;
    const [a, b, w] = t < 0.5 ? [from, mid, t * 2] : [mid, to, (t - 0.5) * 2];
    pts.push([a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]);
  }
  return pts;
}

POS.forEach((p, idx) => {
  const n = idx + 1;
  const poId = uid("po", n);
  const poDate = p.date ?? day("2026-09-05", idx * 4);
  const branch = branchesOf(p.c)[p.br % 2];
  const creator = p.manual ? U.foreman : clientUser(p.c);
  const verified = ["VERIFIED", "PROCESSING", "COMPLETED"].includes(p.status);
  const poNumber = `PO-2026-${pad(n)}`;
  add("purchase_order", {
    id: poId, po_number: poNumber, po_date: poDate, order_channel: p.manual ? "MANUAL" : "DIGITAL",
    transaction_type: "Pembelian", client_id: CLIENT[p.c], client_branch_id: branch.id, site_id: SITES[p.site].id,
    recipient_name: `Penerima ${branch.name}`, recipient_phone: "081200000000", recipient_address: branch.addr,
    status: p.status, notes: null, verified_by: verified ? U.mgmt : null,
    verified_at: verified ? at(day(poDate, 1), 9) : null, created_by: creator,
  });
  audit("PO", poId, null, "SUBMITTED", creator, at(poDate, 8));
  if (p.status === "CANCELLED") audit("PO", poId, "SUBMITTED", "CANCELLED", creator, at(day(poDate, 1), 10), "Dibatalkan sebelum verifikasi");
  if (verified) audit("PO", poId, "SUBMITTED", "VERIFIED", U.mgmt, at(day(poDate, 1), 9));
  if (p.status === "PROCESSING" || p.status === "COMPLETED") audit("PO", poId, "VERIFIED", "PROCESSING", U.mgmt, at(day(poDate, 1), 11));
  if (p.status === "COMPLETED") audit("PO", poId, "PROCESSING", "COMPLETED", U.mgmt, at(day(poDate, 6), 16));

  const poItemIds = p.items.map(([ki, qty], i) => {
    const id = uid("poitem", `${n}-${i}`);
    add("po_item", {
      id, po_id: poId, sku_id: SKUS[ki].id, price_id: priceId(ki, poDate), quantity: qty, unit: SKUS[ki].unit, unit_price: priceAt(ki, poDate),
    });
    return id;
  });

  (p.sos ?? []).forEach((sp, sIdx) => {
    soSeq += 1;
    const soId = uid("so", soSeq);
    const ti = soSeq % 2;
    const d1 = day(poDate, 1);
    const [firstKi, firstQty] = p.items[sp.items[0]];
    const qty = sp.items.reduce((s, i) => s + p.items[i][1], 0);
    const stage = sp.stage;
    const soStatus = stage === 0 ? "CREATED" : stage === 8 ? "COMPLETED" : "LOADED";
    add("sales_order", { id: soId, so_number: `SO-2026-${pad(soSeq)}`, po_id: poId, site_id: SITES[p.site].id, transporter_id: TRANSPORTERS[ti].id, status: soStatus, created_by: U.mgmt });
    audit("SO", soId, null, "CREATED", U.mgmt, at(d1, 11, 5));
    sp.items.forEach((i) => {
      const [ki, q] = p.items[i];
      add("so_item", {
        id: uid("soitem", `${soSeq}-${i}`), sales_order_id: soId, po_item_id: poItemIds[i], quantity: q, unit: SKUS[ki].unit,
        unit_price: priceAt(ki, poDate), oat_price: oatPriceOf(p.site, ki, ti), verified_by: U.mgmt,
      });
    });
    void sIdx; void firstQty;
    if (stage < 1) return;

    // LO
    loSeq += 1;
    const loId = uid("doc-lo", loSeq);
    const d2 = day(poDate, 2);
    add("document", { id: loId, doc_type: "LO", doc_number: `LO-2026-${pad(loSeq)}`, doc_date: d2, sales_order_id: soId, status: "ISSUED", notes: null, created_by: U.foreman });
    add("loading_order", { document_id: loId, doc_type: "LO", issued_by: U.foreman, stock_checked_at: at(d2, 8, 30), quantity: qty, unit: SKUS[firstKi].unit });
    audit("LO", loId, null, "ISSUED", U.foreman, at(d2, 8, 30));
    audit("SO", soId, "CREATED", "LOADED", U.foreman, at(d2, 8, 31));
    if (stage < 2) return;

    // SPP dan DO
    sppSeq += 1; doSeq += 1;
    const sppId = uid("doc-spp", sppSeq), doId = uid("doc-do", doSeq);
    add("document", { id: sppId, doc_type: "SPP", doc_number: `SPP-2026-${pad(sppSeq)}`, doc_date: d2, sales_order_id: soId, status: "ISSUED", notes: null, created_by: U.foreman });
    add("spp", { document_id: sppId, doc_type: "SPP", quantity: qty, unit: SKUS[firstKi].unit });
    audit("SPP", sppId, null, "ISSUED", U.foreman, at(d2, 9));
    add("document", { id: doId, doc_type: "DO", doc_number: `DO-2026-${pad(doSeq)}`, doc_date: d2, sales_order_id: soId, status: "ISSUED", notes: null, created_by: U.foreman });
    add("delivery_order", { document_id: doId, doc_type: "DO", issued_by: U.foreman, quantity: qty, unit: SKUS[firstKi].unit });
    audit("DO", doId, null, "ISSUED", U.foreman, at(d2, 9, 30));
    if (stage < 3) return;

    // Pengiriman
    const myDrivers = DRIVERS.map((d, i) => ({ d, i })).filter((x) => x.d.t === ti);
    const drv = myDrivers[soSeq % myDrivers.length].d;
    const veh = VEHICLES.filter((v) => v.t === ti)[soSeq % 2];
    const shId = uid("shipment", soSeq);
    const d3 = day(poDate, 3);
    const st = ["ASSIGNED", "ASSIGNED", "ASSIGNED", "ASSIGNED", "ACCEPTED", "STARTED"][Math.min(stage, 5)] ?? "COMPLETED";
    const shStatus = stage >= 6 ? "COMPLETED" : st;
    add("shipment", {
      id: shId, sales_order_id: soId, driver_id: drv.id, vehicle_id: veh.id, status: shStatus,
      accepted_at: stage >= 4 ? at(d3, 6) : null, started_at: stage >= 5 ? at(d3, 7) : null, ended_at: stage >= 6 ? at(d3, 12) : null,
    });
    audit("SHIPMENT", shId, null, "ASSIGNED", U.transporter, at(d2, 15));
    if (stage >= 4) audit("SHIPMENT", shId, "ASSIGNED", "ACCEPTED", U.driver, at(d3, 6));
    if (stage >= 5) audit("SHIPMENT", shId, "ACCEPTED", "STARTED", U.driver, at(d3, 7));
    if (stage >= 6) audit("SHIPMENT", shId, "STARTED", "COMPLETED", U.driver, at(d3, 12));
    if (stage >= 5) {
      const pts = route([SITES[p.site].lat, SITES[p.site].lng], [branch.lat, branch.lng], p.bulk ? 6 : 24, stage === 5 ? 0.55 : 1);
      pts.forEach((pt, i) =>
        add("tracking_log", {
          id: uid("track", `${shId}-${i}`), shipment_id: shId, latitude: +pt[0].toFixed(6), longitude: +pt[1].toFixed(6),
          speed_kmh: 38 + ((i * 7) % 25), recorded_at: at(d3, 7 + Math.floor((i * 5) / 24), (i * 12) % 60),
        }),
      );
    }
    if (stage < 6) return;

    // BAST
    bastSeq += 1;
    const bastId = uid("doc-bast", bastSeq);
    const signed = stage === 8;
    const received = signed ? qty - (bastSeq % 2 === 0 ? 20 : 0) : null;
    add("document", { id: bastId, doc_type: "BAST", doc_number: `BAST-2026-${pad(bastSeq)}`, doc_date: d3, sales_order_id: soId, status: "ISSUED", notes: null, created_by: U.driver });
    add("bast", {
      document_id: bastId, doc_type: "BAST", bast_date: d3, recipient_address: branch.addr, receiver_name: `Penerima ${branch.name}`,
      amount_shipped: qty, amount_received: received, unit: SKUS[firstKi].unit, verified_by: signed ? clientUser(p.c) : null,
      verified_at: signed ? at(day(poDate, 4), 10) : null,
    });
    audit("BAST", bastId, null, "ISSUED", U.driver, at(d3, 12));
    const sigId = uid("sig", bastSeq);
    add("signature", {
      id: sigId, document_id: bastId, signer_id: clientUser(p.c), provider: "mock",
      provider_ref: signed ? `MOCK-${uid("ref", bastSeq).slice(0, 8).toUpperCase()}` : null,
      status: signed ? "SIGNED" : "PENDING", signed_at: signed ? at(day(poDate, 4), 10) : null,
    });
    audit("SIGNATURE", sigId, null, "PENDING", U.driver, at(d3, 12));
    // Foto BAST dan OCR
    fileSeq += 1;
    const fileId = uid("file", fileSeq);
    add("document_file", {
      id: fileId, document_id: bastId, file_name: `bast-${pad(bastSeq)}.svg`, file_url: "/uploads/seed/bast-sample.svg",
      mime_type: "image/svg+xml", file_size_bytes: 700, source: "DRIVER_UPLOAD", uploaded_by: U.driver, uploaded_at: at(d3, 12, 20),
    });
    const failed = stage === 7;
    add("ocr_result", {
      id: uid("ocr", fileSeq), document_file_id: fileId, status: failed ? "FAILED" : bastSeq === 4 ? "REVIEWED" : "SUCCESS",
      raw_text: failed ? null : `BAST-2026-${pad(bastSeq)} diterima ${qty} liter`,
      extracted_data: failed ? null : JSON.stringify({ docNumber: `BAST-2026-${pad(bastSeq)}`, receiverName: `Penerima ${branch.name}`, amountReceived: received ?? qty }),
      confidence: failed ? null : 0.92, reviewed_by: !failed && bastSeq === 4 ? U.foreman : null,
      reviewed_at: !failed && bastSeq === 4 ? at(day(poDate, 4), 14) : null, processed_at: at(d3, 12, 25),
      attempt_count: failed ? 3 : 1, last_error: failed ? "Teks tidak terbaca (kualitas foto rendah)" : null,
    });
    if (!signed) return;

    audit("SIGNATURE", sigId, "PENDING", "SIGNED", clientUser(p.c), at(day(poDate, 4), 10));
    audit("SO", soId, "LOADED", "COMPLETED", clientUser(p.c), at(day(poDate, 4), 10, 1));
    outs.push({ key: balanceKey(p.site, firstKi), qty, bastId, ts: at(day(poDate, 4), 10, 1), by: clientUser(p.c) });
    completedSos.push({ so: soId, client: p.c, ti, qty: received ?? qty, unitPrice: priceAt(firstKi, poDate), oat: oatPriceOf(p.site, firstKi, ti), po: poNumber, ts: at(day(poDate, 5), 9) });
  });
});

// ---------- Stok ----------
SITES.forEach((s, si) =>
  SKUS.forEach((k, ki) => {
    const key = balanceKey(si, ki);
    let bal = opening[key];
    add("stock_movement", {
      id: uid("mov-in", key), stock_balance_id: balanceId(si, ki), movement_type: "IN", quantity: bal, balance_after: bal,
      bast_document_id: null, notes: "Saldo awal", created_by: U.mgmt, created_at: "2026-09-01T07:00:00+00:00",
    });
    let restock = 0;
    outs.filter((o) => o.key === key).sort((a, b) => a.ts.localeCompare(b.ts)).forEach((o) => {
      // Isi ulang bila saldo akan menyentuh batas bawah, agar saldo tidak pernah negatif.
      if (bal - o.qty < k.min * 0.5) {
        const add_ = Math.round((k.cap * 0.8 - bal) / 1000) * 1000;
        bal += add_;
        restock += 1;
        add("stock_movement", {
          id: uid("mov-re", `${key}-${restock}`), stock_balance_id: balanceId(si, ki), movement_type: "IN", quantity: add_, balance_after: bal,
          bast_document_id: null, notes: "Penerimaan dari kilang", created_by: U.mgmt, created_at: `${o.ts.slice(0, 10)}T05:00:00+00:00`,
        });
      }
      bal -= o.qty;
      add("stock_movement", {
        id: uid("mov-out", o.bastId), stock_balance_id: balanceId(si, ki), movement_type: "OUT", quantity: o.qty, balance_after: bal,
        bast_document_id: o.bastId, notes: null, created_by: o.by, created_at: o.ts,
      });
    });
    add("stock_balance", { id: balanceId(si, ki), site_id: s.id, sku_id: k.id, quantity: bal, min_quantity: k.min, capacity: k.cap, updated_at: "2026-11-30T07:00:00+00:00" });
  }),
);

// ---------- Invoice ----------
let invSeq = 0;
function invoice(type: "CLIENT" | "TRANSPORTER", party: string, items: typeof completedSos, status: string, from: string, to: string) {
  invSeq += 1;
  const id = uid("invoice", invSeq);
  const price = (i: (typeof completedSos)[number]) => (type === "CLIENT" ? i.unitPrice : i.oat);
  const total = items.reduce((s, i) => s + i.qty * price(i), 0);
  add("invoice", {
    id, invoice_number: `INV-${type === "CLIENT" ? "C" : "T"}-2026-${pad(invSeq)}`, invoice_type: type,
    client_id: type === "CLIENT" ? party : null, transporter_id: type === "TRANSPORTER" ? party : null,
    period_start: from, period_end: to, issued_at: status === "DRAFT" ? null : "2026-12-01T03:00:00+00:00",
    total_amount: total, status,
  });
  items.forEach((i, k) =>
    add("invoice_item", {
      id: uid("invitem", `${invSeq}-${k}`), invoice_id: id, sales_order_id: i.so, description: `Pengiriman ${i.po}`,
      quantity: i.qty, unit_price: price(i),
    }),
  );
}
const MONTHS: [string, string, string][] = [["2026-09-01", "2026-09-30", "PAID"], ["2026-10-01", "2026-10-31", "PAID"], ["2026-11-01", "2026-11-30", "ISSUED"], ["2026-12-01", "2026-12-31", "DRAFT"]];
for (const [from, to, st] of MONTHS) {
  const inM = (c: (typeof completedSos)[number]) => c.ts.slice(0, 10) >= from && c.ts.slice(0, 10) <= to;
  for (const cl of ["A", "B"] as const) {
    const items = completedSos.filter((c) => c.client === cl && inM(c));
    if (items.length) invoice("CLIENT", CLIENT[cl], items, st, from, to);
  }
  TRANSPORTERS.forEach((t, ti) => {
    const items = completedSos.filter((c) => c.ti === ti && inM(c));
    if (items.length) invoice("TRANSPORTER", t.id, items, st === "PAID" ? "PAID" : st === "ISSUED" ? "ISSUED" : "DRAFT", from, to);
  });
}

// ---------- Tulis ke database ----------
const ORDER = [
  "role", "region", "client", "sku", "client_branch", "site", "transporter", "app_user", "vehicle", "driver", "price", "oat_price",
  "purchase_order", "po_item", "sales_order", "so_item", "stock_balance", "document", "loading_order", "spp", "delivery_order", "bast",
  "shipment", "tracking_log", "document_file", "ocr_result", "signature", "stock_movement", "invoice", "invoice_item", "audit_log",
];

async function main() {
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DIRECT_URL atau DATABASE_URL belum diisi");
  const db = new Client({ connectionString: url });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query(`TRUNCATE ${[...ORDER].reverse().join(", ")} RESTART IDENTITY CASCADE`);
    for (const table of ORDER) {
      const list = rows[table] ?? [];
      // Kelompokkan baris berkolom sama lalu sisipkan per paket agar cepat ke Supabase.
      const groups = new Map<string, Row[]>();
      for (const r of list) {
        const sig = Object.keys(r).join(",");
        (groups.get(sig) ?? groups.set(sig, []).get(sig)!).push(r);
      }
      for (const [sig, g] of groups) {
        const cols = sig.split(",");
        const size = Math.max(1, Math.floor(60000 / cols.length / 1) > 200 ? 200 : Math.floor(60000 / cols.length));
        for (let i = 0; i < g.length; i += size) {
          const chunk = g.slice(i, i + size);
          const vals: unknown[] = [];
          const tuples = chunk.map((r) => `(${cols.map((c) => { vals.push(r[c]); return `$${vals.length}`; }).join(", ")})`);
          await db.query(`INSERT INTO ${table} (${cols.join(", ")}) VALUES ${tuples.join(", ")}`, vals);
        }
      }
    }
    await db.query("COMMIT");
    const counts = ORDER.map((t) => `${t}=${rows[t]?.length ?? 0}`).join(" ");
    console.log("Seed selesai:", counts);
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
