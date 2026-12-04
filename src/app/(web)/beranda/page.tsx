import { AlertTriangle, Boxes, ClipboardList, FileClock, FileScan, Gauge, Receipt, ScrollText, Timer, Truck, Wallet } from "lucide-react";
import Link from "next/link";
import { requireSession } from "@/app/_fe/session";
import { AlertList, type AlertItem } from "@/components/ds/alert-list";
import { KpiCard } from "@/components/ds/kpi-card";
import { PageHeader } from "@/components/ds/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BarList } from "@/components/ds/bar-list";
import { DashboardFilters } from "@/components/ds/dashboard-filters";
import { DashboardRefresh } from "@/components/ds/dashboard-refresh";
import { FunnelChart } from "@/components/ds/funnel-chart";
import { RangeTabs } from "@/components/ds/range-tabs";
import { StatusBadge } from "@/components/ds/status-badge";
import { StatusMix } from "@/components/ds/status-mix";
import { listClients, listSites } from "@/features/master-data";
import { dashboardData } from "@/features/reporting";
import type { DashboardData, DashboardSummary } from "@/features/reporting/types";
import { cn } from "@/lib/utils";
import { formatDateLong, formatDateShort, formatLiter, formatNumber, formatRupiah, formatRupiahRingkas } from "@/lib/format";
import { TrendSection } from "./trend-section";

const act = (href: string, label: string) => (
  <Link href={href} className={buttonVariants({ size: "sm", className: "flex-1" })}>{label}</Link>
);

/** Delta terhadap periode sebelumnya. `lowerIsBetter` membalik arti warna (waktu siklus turun adalah baik). */
function delta(value: number | null, prev: number | null, lowerIsBetter = false) {
  if (value == null || prev == null) return undefined;
  if (prev === 0) return value === 0 ? { text: "Sama dengan periode lalu", tone: "muted" as const } : { text: "Baru, periode lalu 0", tone: "muted" as const };
  const pct = Math.round(((value - prev) / prev) * 100);
  if (pct > 999) return { text: "Naik >999%", suffix: "vs periode lalu", tone: "good" as const };
  if (pct === 0) return { text: "Sama dengan periode lalu", tone: "muted" as const };
  const good = lowerIsBetter ? pct < 0 : pct > 0;
  return { text: `${pct > 0 ? "+" : ""}${formatNumber(pct)}%`, suffix: "vs periode lalu", tone: good ? ("good" as const) : ("bad" as const) };
}
const hours = (h: number | null) => (h == null ? "-" : h >= 48 ? `${formatNumber(h / 24, 1)} hari` : `${formatNumber(h, 1)} jam`);

export default async function BerandaPage({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string; site?: string; client?: string }> }) {
  const u = await requireSession();
  const sp = await searchParams;
  const res = await dashboardData({ range: sp.range, from: sp.from, to: sp.to, siteId: sp.site, clientId: sp.client });
  const r = u.role;
  const mg = r === "MANAGEMENT";
  const [sites, clients] = mg ? await Promise.all([listSites(), listClients()]) : [null, null];
  if (!res.ok) {
    return (
      <>
        <PageHeader title={`Halo, ${u.name}`} subtitle={formatDateLong(new Date())} />
        <p role="alert" className="rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-sm text-danger-fg">{res.error.message}</p>
      </>
    );
  }
  const d: DashboardData = res.data;
  const s: DashboardSummary = d.summary;
  const po = s.poByStatus;
  const k = d.kpi;
  const qs = `from=${d.from}&to=${d.to}`;
  const alerts: AlertItem[] = [];
  if (s.lowStockCount > 0) alerts.push({ id: "stok", icon: AlertTriangle, tone: "danger", title: "Stok di bawah minimum", description: `${s.lowStockCount} produk perlu isi ulang`, time: "Sekarang", actionLabel: "Lihat", href: "/stok" });
  if (s.ocrFailedCount > 0) alerts.push({ id: "ocr", icon: FileScan, tone: "danger", title: "OCR BAST gagal", description: `${s.ocrFailedCount} berkas perlu input manual`, time: "Sekarang", actionLabel: "Input", href: "/ocr" });
  if (s.pendingSignatureCount > 0) alerts.push({ id: "ttd", icon: ScrollText, tone: "warning", title: "BAST menunggu tanda tangan", description: `${s.pendingSignatureCount} dokumen`, time: "Sekarang", actionLabel: "Lihat", href: "/dokumen" });
  if ((po.SUBMITTED ?? 0) > 0 && mg) alerts.push({ id: "po", icon: FileClock, tone: "info", title: "PO menunggu verifikasi", description: `${po.SUBMITTED} PO diajukan`, time: "Sekarang", actionLabel: "Buka", href: "/pesanan" });
  const stuck = d.funnel.stages.reduce((a, x) => a + x.stuck, 0);
  if (stuck > 0) alerts.push({ id: "macet", icon: Timer, tone: "warning", title: "Order macet", description: `${stuck} PO tanpa aktivitas lebih dari ${d.ops.stuckDays} hari`, time: "Periode ini", actionLabel: "Telusuri", href: `/laporan?${qs}` });
  if (r === "FOREMAN" && d.ops.soAwaitingLo > 0) alerts.push({ id: "lo", icon: ClipboardList, tone: "info", title: "SO menunggu LO", description: `${d.ops.soAwaitingLo} SO siap dimuat`, time: "Sekarang", actionLabel: "Terbitkan", href: "/lo/baru" });
  if (r === "FOREMAN" && d.ops.loAwaitingDoc > 0) alerts.push({ id: "spp", icon: ScrollText, tone: "info", title: "SPP atau DO belum terbit", description: `${d.ops.loAwaitingDoc} SO`, time: "Sekarang", actionLabel: "Terbitkan", href: "/dokumen/terbitkan" });
  if ((r === "TRANSPORTER" || mg) && d.ops.awaitingAssign > 0) alerts.push({ id: "tugas", icon: Truck, tone: "info", title: "SO menunggu penugasan driver", description: `${d.ops.awaitingAssign} SO`, time: "Sekarang", actionLabel: "Tugaskan", href: "/penugasan" });

  const ordersLabel = d.ordersLabel;
  return (
    <>
      <DashboardRefresh seconds={60} />
      <PageHeader
        title={`Halo, ${u.name}`}
        subtitle={`${formatDateLong(new Date())}. Periode ${formatDateShort(`${d.from}T00:00:00+07:00`)} sampai ${formatDateShort(`${d.to}T00:00:00+07:00`)}`}
        actions={r === "FOREMAN" ? <Link href="/pesanan/baru" className={buttonVariants({ className: "w-full sm:w-auto" })}>Buat PO</Link> : undefined}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <RangeTabs value={d.range} from={d.from} to={d.to} />
        {mg ? <DashboardFilters sites={sites?.ok ? sites.data.map((x) => ({ id: x.id, name: x.name })) : []} clients={clients?.ok ? clients.data : []} /> : null}
      </div>

      {/* Ringkasan periode */}
      <div className={cn("grid grid-cols-1 gap-3 xs:grid-cols-2 sm:gap-4 xl:grid-cols-4", r === "TRANSPORTER" && "gap-2 sm:gap-3")}>
        <KpiCard compact={r === "TRANSPORTER"} accent={1} icon={ClipboardList} label={ordersLabel} value={formatNumber(k.orders.value ?? 0)} delta={delta(k.orders.value, k.orders.prev)} footer={<Link href={r === "TRANSPORTER" ? "/penugasan" : `/laporan?${qs}`} className="touch-link font-medium text-foreground underline-offset-4 hover:underline">{r === "TRANSPORTER" ? "Buka penugasan" : "Lihat daftar PO"}</Link>} />
        <KpiCard compact={r === "TRANSPORTER"} accent={2} icon={Wallet} label={r === "TRANSPORTER" ? "Nilai tarif OAT" : "Nilai order"} value={formatRupiahRingkas(k.value.value ?? 0)} delta={delta(k.value.value, k.value.prev)} footer={r === "TRANSPORTER" ? "Dari BAST yang ditandatangani" : "Tanpa PO dibatalkan"} />
        <KpiCard compact={r === "TRANSPORTER"} accent={4} icon={Truck} label="Volume terkirim" value={formatLiter(k.volume.value ?? 0)} delta={delta(k.volume.value, k.volume.prev)} footer="BAST ditandatangani" />
        {r === "TRANSPORTER" ? (
          <KpiCard compact accent={5} icon={Truck} label="Pengiriman aktif" value={formatNumber(s.shipmentsActive)} footer={<>Hari ini <b>{s.shipmentsToday}</b>. <Link href="/armada" className="touch-link font-medium text-foreground underline-offset-4 hover:underline">Pantau armada</Link></>} />
        ) : (
          <KpiCard accent={5} icon={Gauge} label="Tingkat selesai" value={k.completion.value == null ? "-" : `${k.completion.value}%`} delta={delta(k.completion.value, k.completion.prev)} footer={<>Waktu siklus <b>{hours(k.cycleHours.value)}</b></>} />
        )}
      </div>

      {/* Tren dan corong */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-h2">Tren harian</CardTitle><CardDescription>Arahkan kursor atau gunakan panah kiri kanan untuk melihat angka per hari</CardDescription></CardHeader>
          <div className="px-(--card-spacing)"><TrendSection points={d.trend} ordersLabel={ordersLabel} /></div>
        </Card>
        {r === "TRANSPORTER" ? (
          <Card>
            <CardHeader><CardTitle className="text-h2">{d.funnel.title}</CardTitle><CardDescription>Klik tahap untuk melihat daftarnya</CardDescription></CardHeader>
            <div className="px-2"><FunnelChart stages={d.funnel.stages} /></div>
          </Card>
        ) : (
          <Card>
            <CardHeader><CardTitle className="text-h2">Status PO</CardTitle><CardDescription>Komposisi PO pada periode</CardDescription></CardHeader>
            <div className="px-(--card-spacing)"><StatusMix counts={d.poStatusMix} /></div>
          </Card>
        )}
      </div>

      {r !== "TRANSPORTER" ? <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="text-h2">{d.funnel.title}</CardTitle><CardDescription>Klik tahap untuk melihat daftarnya</CardDescription></CardHeader>
          <div className="px-2"><FunnelChart stages={d.funnel.stages} stuckDays={d.ops.stuckDays} /></div>
        </Card>
        {d.recentPo.length > 0 ? (
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle className="text-h2">PO terbaru</CardTitle><CardDescription>Enam PO terakhir pada periode</CardDescription></CardHeader>
            <ul className="flex flex-col divide-y px-(--card-spacing)">
              {d.recentPo.map((p) => (
                <li key={p.id}>
                  <Link href={`/pesanan/${p.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50">
                    <span className="flex min-w-0 flex-col"><span className="text-sm font-medium">{p.poNumber}</span><span className="truncate text-caption">{p.client} · {formatDateShort(`${p.date}T00:00:00+07:00`)}</span></span>
                    <span className="flex items-center gap-3"><span className="text-sm tabular-nums">{formatRupiah(p.value)}</span><StatusBadge domain="po" value={p.status as "SUBMITTED"} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div> : null}

      {/* Distribusi */}
      <div className={r === "TRANSPORTER" ? "grid gap-4 lg:grid-cols-3" : d.topClients.length > 0 ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3 md:[&>*:last-child:nth-child(odd)]:col-span-2 xl:[&>*:last-child:nth-child(odd)]:col-span-1" : "grid gap-4 md:grid-cols-2"}>
        <Card><CardHeader><CardTitle className="text-h2">Volume per site</CardTitle><CardDescription>BBM terkirim pada periode</CardDescription></CardHeader><div className="px-(--card-spacing)"><BarList rows={d.bySite} format={formatLiter} /></div></Card>
        <Card><CardHeader><CardTitle className="text-h2">Volume per kelompok produk</CardTitle><CardDescription>BBM, avtur, pelumas</CardDescription></CardHeader><div className="px-(--card-spacing)"><BarList rows={d.bySkuGroup.map((x) => ({ ...x, name: ({ BBM: "BBM", AVTUR: "Avtur", PELUMAS: "Pelumas" } as Record<string, string>)[x.name] ?? x.name }))} format={formatLiter} /></div></Card>
        {d.topClients.length > 0 ? <Card><CardHeader><CardTitle className="text-h2">Client teratas</CardTitle><CardDescription>Berdasarkan nilai order</CardDescription></CardHeader><div className="px-(--card-spacing)"><BarList rows={d.topClients} format={formatRupiah} /></div></Card> : null}
        {r === "TRANSPORTER" ? <Card className="gap-0 px-0 md:col-span-2 lg:col-span-1">
        <CardHeader className="pb-3">
          <CardTitle className="text-h2">Peringatan</CardTitle>
          <CardDescription>{alerts.length} terbuka</CardDescription>
        </CardHeader>
        {alerts.length ? <AlertList items={alerts} /> : <p className="px-4 pb-4 text-sm text-muted-foreground">Tidak ada peringatan.</p>}
      </Card> : null}
      </div>

      {/* Operasional saat ini */}
      {r !== "TRANSPORTER" ? <div className="grid grid-cols-1 gap-3 xs:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {mg && <>
          <KpiCard accent={1} icon={Truck} label="Pengiriman aktif" value={String(s.shipmentsActive)} footer={<>Hari ini <b>{s.shipmentsToday}</b></>} actions={act("/armada", "Lihat armada")} />
          <KpiCard accent={2} icon={ClipboardList} label="PO menunggu verifikasi" value={String(po.SUBMITTED ?? 0)} actions={act("/pesanan", "Proses PO")} />
          <KpiCard accent={3} icon={Boxes} label="Stok di bawah minimum" value={String(s.lowStockCount)} delta={s.lowStockCount ? { text: "Perlu tindakan", tone: "bad" } : undefined} actions={act("/stok", "Lihat stok")} />
          <KpiCard accent={4} icon={Receipt} label="Tagihan belum lunas" value={formatRupiah(s.invoiceUnpaidTotal)} footer={<>Draf <b>{s.invoiceDraftCount}</b></>} actions={act("/invoice", "Lihat invoice")} />
        </>}
        {r === "FOREMAN" && <>
          <KpiCard accent={1} icon={ClipboardList} label="SO menunggu LO" value={String(d.ops.soAwaitingLo)} actions={act("/lo/baru", "Terbitkan LO")} />
          <KpiCard accent={2} icon={ScrollText} label="SPP atau DO belum terbit" value={String(d.ops.loAwaitingDoc)} actions={act("/dokumen/terbitkan", "Terbitkan")} />
          <KpiCard accent={3} icon={Boxes} label="Stok di bawah minimum" value={String(s.lowStockCount)} delta={s.lowStockCount ? { text: "Perlu tindakan", tone: "bad" } : undefined} actions={act("/stok", "Lihat stok")} />
          <KpiCard accent={4} icon={FileScan} label="OCR gagal" value={String(s.ocrFailedCount)} actions={act("/ocr", "Input manual")} />
        </>}
        {r === "CLIENT" && <>
          <KpiCard accent={1} icon={ClipboardList} label="PO aktif" value={String((po.SUBMITTED ?? 0) + (po.VERIFIED ?? 0) + (po.PROCESSING ?? 0))} actions={act("/pesanan", "Lihat PO")} />
          <KpiCard accent={2} icon={Truck} label="Dalam perjalanan" value={String(s.shipmentsActive)} />
          <KpiCard accent={5} icon={ScrollText} label="BAST menunggu tanda tangan" value={String(s.pendingSignatureCount)} actions={act("/dokumen", "Buka BAST")} />
          <KpiCard accent={4} icon={Receipt} label="Invoice belum lunas" value={String(s.invoiceDraftCount)} actions={act("/invoice", "Lihat invoice")} />
        </>}
      </div> : null}

      {r !== "TRANSPORTER" ? <Card className="gap-0 px-0">
        <CardHeader className="pb-3">
          <CardTitle className="text-h2">Peringatan</CardTitle>
          <CardDescription>{alerts.length} terbuka</CardDescription>
        </CardHeader>
        {alerts.length ? <AlertList items={alerts} /> : <p className="px-4 pb-4 text-sm text-muted-foreground">Tidak ada peringatan.</p>}
      </Card> : null}
    </>
  );
}
