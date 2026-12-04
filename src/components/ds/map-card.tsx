import { MapPin } from "lucide-react";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Marker = { left: string; top: string; tone: "primary" | "warning" };

const MARKERS: Marker[] = [
  { left: "28%", top: "40%", tone: "primary" },
  { left: "55%", top: "58%", tone: "warning" },
  { left: "72%", top: "30%", tone: "primary" },
];

/** Penampung peta armada. Peta sebenarnya (Leaflet atau MapLibre) menggantikan area abu-abu. */
export function MapCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Peta armada</CardTitle>
        <CardDescription>3 kendaraan aktif, pembaruan 14.05 WIB</CardDescription>
        <CardAction>
          <a href="#" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline lg:min-h-8">
            Buka peta penuh
          </a>
        </CardAction>
      </CardHeader>
      <div className="px-(--card-spacing)">
        <div className="relative grid h-70 place-items-center overflow-hidden rounded-lg bg-muted sm:h-90">
          <span className="flex items-center gap-2 text-caption">
            <MapPin aria-hidden className="size-4" />
            Area peta (Leaflet atau MapLibre)
          </span>
          {MARKERS.map((m) => (
            <span
              key={m.left}
              aria-hidden
              style={{ left: m.left, top: m.top }}
              className={
                m.tone === "primary"
                  ? "absolute size-3 rounded-full bg-primary ring-4 ring-primary/20"
                  : "absolute size-3 rounded-full bg-warning ring-4 ring-warning/20"
              }
            />
          ))}
        </div>
      </div>
    </Card>
  );
}
