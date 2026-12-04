import {
  AlertTriangle,
  FileClock,
  FileScan,
  ScrollText,
} from "lucide-react";
import { AlertList, type AlertItem } from "@/components/ds/alert-list";
import { KpiCard } from "@/components/ds/kpi-card";
import { Button } from "@/components/ui/button";
import { MapCard } from "@/components/ds/map-card";
import { TrendCard } from "@/components/ds/trend-card";
import { StockTriple } from "@/components/ds/stock-triple";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const ALERTS: AlertItem[] = [
  { id: "a1", icon: AlertTriangle, tone: "danger", title: "Avtur di bawah minimum", description: "Depot Bandung, tersedia 4.200 L", time: "14.05 WIB", actionLabel: "Lihat", href: "#" },
  { id: "a2", icon: FileScan, tone: "danger", title: "OCR BAST gagal", description: "BAST-2026-0042, 3 percobaan", time: "13.40 WIB", actionLabel: "Input", href: "#" },
  { id: "a3", icon: ScrollText, tone: "warning", title: "LO belum ber-BAST", description: "LO-2026-0017, 2 hari", time: "09.15 WIB", actionLabel: "Lihat", href: "#" },
  { id: "a4", icon: FileClock, tone: "info", title: "PO menunggu verifikasi", description: "PO-2026-0111, Client A", time: "08.30 WIB", actionLabel: "Buka", href: "#" },
];

export function KpiGrid() {
  return (
    <div className="grid grid-cols-1 gap-3 xs:grid-cols-2 sm:gap-4 xl:grid-cols-4">
      <KpiCard
        label="Armada aktif"
        value="7/10"
        delta={{ text: "2 terlambat", tone: "bad" }}
        footer={<>Utilisasi <b>70%</b> dari armada</>}
      />
      <KpiCard
        label="PO baru"
        value="12"
        delta={{ text: "+3", tone: "good", suffix: "dibanding kemarin" }}
        actions={
          <>
            <Button size="sm" className="flex-1">Verifikasi</Button>
            <Button size="sm" variant="outline" className="flex-1">Lihat</Button>
          </>
        }
      />
      <KpiCard
        label="Stok di bawah minimum"
        value="2"
        delta={{ text: "Avtur dan Pelumas A", tone: "bad" }}
        footer={<>Terendah <b>8%</b> dari batas minimum</>}
      />
      <KpiCard
        label="Invoice draf"
        value="4"
        delta={{ text: "1 draf lewat 7 hari", tone: "warn" }}
        bars={[3, 5, 4, 6, 2, 7, 5, 4, 8, 6, 3, 5, 9, 7, 6, 4, 8, 5, 7, 10, 6, 8, 9, 7]}
      />
    </div>
  );
}

export function TrendKpiGrid() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
      <TrendCard
        label="Volume terkirim"
        unit="L"
        value="168.590"
        delta="+15.860 (+10,4%)"
        good
        period="7 hari terakhir"
        series={[10, 12, 13, 15, 14, 12, 11, 10, 11, 13, 13, 12, 15, 17]}
      />
      <TrendCard
        label="Pengiriman tepat waktu"
        unit="%"
        value="94,7%"
        delta="+1,8 poin"
        good
        period="14 hari terakhir"
        series={[11, 10, 12, 14, 13, 12, 14, 16, 15, 17, 16, 15, 17, 18]}
      />
      <TrendCard
        label="Stok tersedia avtur"
        unit="L"
        value="4.200"
        delta="-1.800 (-30,0%)"
        good={false}
        period="7 hari terakhir"
        series={[18, 17, 17, 19, 18, 18, 19, 17, 16, 17, 15, 14, 12, 11]}
      />
    </div>
  );
}

export function MapAndAlerts() {
  return (
    <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <MapCard />
      </div>
      <Card className="gap-0 px-0">
        <CardHeader className="pb-3">
          <CardTitle className="text-h2">Peringatan</CardTitle>
          <CardDescription>4 terbuka</CardDescription>
        </CardHeader>
        <AlertList items={ALERTS} />
      </Card>
    </div>
  );
}

export function StockSection() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-h2">Stok per site</CardTitle>
        <CardDescription>Saldo resmi, dialokasikan (LO belum BAST), dan tersedia</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2">
        <StockTriple site="Depot Bandung" product="Pertalite" official={50000} allocated={19000} minimum={10000} />
        <StockTriple site="Depot Bandung" product="Avtur" official={20000} allocated={15800} minimum={5000} />
      </CardContent>
    </Card>
  );
}
