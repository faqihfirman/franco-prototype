import { Plus } from "lucide-react";
import { PageHeader } from "@/components/ds/page-header";
import { AppShell } from "@/components/shell/app-shell";
import { Button } from "@/components/ui/button";
import { formatDateLong } from "@/lib/format";
import { ShipmentsTable } from "./_sections/shipments-table";
import { KpiGrid, MapAndAlerts, TrendKpiGrid, StockSection } from "./_sections/dashboard";
import { BadgeMatrix, ColorSwatches, SpacingRadius, TypeScale } from "./_sections/foundation";
import { DriverMock } from "./_sections/driver-mock";
import { Section } from "./_sections/section";
import { ButtonsCard, FormCard, StatesGrid } from "./_sections/states-forms";

export const metadata = { title: "Pratinjau komponen | Franco" };

const TODAY = "2026-12-01T07:05:00Z";

export default function PlanComponentPage() {
  return (
    <AppShell role="MANAGEMENT" activeHref="/beranda" userName="Dewi Management" scope="semua site">
      <PageHeader
        title="Beranda Distribusi"
        subtitle={`${formatDateLong(TODAY)}, Jaringan Jawa Barat`}
        actions={
          <>
            <Button variant="outline">Laporan stok</Button>
            <Button>
              <Plus aria-hidden data-icon="inline-start" />
              PO baru
            </Button>
          </>
        }
      />
      <KpiGrid />
      <TrendKpiGrid />
      <MapAndAlerts />
      <StockSection />
      <ShipmentsTable />

      <Section id="buttons-forms" title="Tombol dan form" description="Dialog konfirmasi untuk aksi yang tidak dapat dibatalkan">
        <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
          <ButtonsCard />
          <FormCard />
        </div>
      </Section>
      <Section id="states" title="Memuat, kosong, error">
        <StatesGrid />
      </Section>
      <Section id="badges" title="Matriks badge status" description="Teks Indonesia di layar, nilai enum mentah di tooltip (title)">
        <BadgeMatrix />
      </Section>
      <Section id="type" title="Skala tipografi (Poppins)">
        <TypeScale />
      </Section>
      <Section id="colors" title="Token warna" description="Warna merek dihampiri dari logo, bukan panduan merek resmi [ASUMSI]">
        <ColorSwatches />
      </Section>
      <Section id="spacing" title="Spasi dan sudut">
        <SpacingRadius />
      </Section>
      <Section id="driver" title="PWA driver (360 px)" description="Navigasi bawah 3 item, aksi utama menempel di atasnya">
        <DriverMock />
      </Section>
    </AppShell>
  );
}
