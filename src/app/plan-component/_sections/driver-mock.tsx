import { Camera, MapPin } from "lucide-react";
import { StatusBadge } from "@/components/ds/status-badge";
import { DriverShell } from "@/components/shell/driver-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatLiter } from "@/lib/format";

export function DriverMock() {
  return (
    <div className="relative mx-auto h-160 w-90 max-w-full overflow-y-auto rounded-[28px] border-4 border-foreground/80 bg-background">
      <DriverShell
        title="Pengiriman"
        activeTab="pengiriman"
        className="min-h-152"
        primaryAction={<Button size="lg" className="w-full">Mulai pengiriman</Button>}
      >
        <Card size="sm" className="gap-2">
          <div className="flex items-start justify-between gap-2 px-(--card-spacing)">
            <span className="text-sm font-semibold">SO-2026-0031</span>
            <StatusBadge domain="shipment" value="ACCEPTED" />
          </div>
          <p className="px-(--card-spacing) text-sm">Depot Bandung ke SPBU Cimahi</p>
          <p className="px-(--card-spacing) text-caption">{formatLiter(10000)}, Pertalite</p>
          <label className="flex min-h-11 items-center justify-between gap-3 px-(--card-spacing) text-sm">
            <span className="flex items-center gap-2">
              <MapPin aria-hidden className="size-4 text-success" />
              Simulasi GPS
            </span>
            <input type="checkbox" role="switch" className="peer sr-only" />
            <span aria-hidden className="relative h-6 w-11 rounded-full bg-input transition-colors peer-checked:bg-primary peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-background after:transition-transform peer-checked:after:translate-x-5" />
          </label>
        </Card>
        <Card size="sm" className="gap-2">
          <div className="flex items-start justify-between gap-2 px-(--card-spacing)">
            <span className="text-sm font-semibold">BAST SO-2026-0030</span>
            <StatusBadge domain="signature" value="PENDING" />
          </div>
          <div className="flex flex-col gap-1.5 px-(--card-spacing)">
            <span className="flex items-center gap-1.5 text-label"><Camera aria-hidden className="size-4" />Foto BAST</span>
            <Input type="file" accept="image/*" capture="environment" aria-label="Foto BAST dari kamera" />
          </div>
        </Card>
      </DriverShell>
    </div>
  );
}
