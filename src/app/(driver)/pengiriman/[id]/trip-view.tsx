"use client";

import "leaflet/dist/leaflet.css";
import { Check, FlaskConical, Play, RotateCcw, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { MeterBar } from "@/components/ds/meter-bar";
import { Card } from "@/components/ui/card";
import type { RoutePoints, ShipmentStatus, TrackPoint } from "@/features/delivery/types";
import { formatTime } from "@/lib/format";
import { fetchRoadRoute, kmTravelled, pointAlong, type RoadRoute } from "@/lib/routing";
import { cn } from "@/lib/utils";

const DEMO_MS = 5000;
const SPEED_KMH = 40;
const TRUCK = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>';
const PIN = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" stroke="white" stroke-width="1.5"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3" fill="white"/></svg>';

type Props = {
  status: ShipmentStatus;
  route: RoutePoints;
  trail: TrackPoint[];
  destination: string | null;
  siteName: string;
  steps: { acceptedAt: string | null; startedAt: string | null; endedAt: string | null };
};

/** Bagian rute dari awal sampai `km`, berakhir tepat di titik km tersebut. */
function slice(route: RoadRoute, km: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < route.points.length && route.cumKm[i] <= km; i++) out.push([route.points[i].latitude, route.points[i].longitude]);
  const p = pointAlong(route, km);
  out.push([p.latitude, p.longitude]);
  return out;
}

/**
 * Tampilan mengantar ala aplikasi ojek online: peta rute di atas, lembar info di bawah dengan progres,
 * sisa jarak, perkiraan tiba, dan langkah status. Tombol demo menjalankan truk dari asal ke tujuan selama
 * 5 detik, murni di klien tanpa menulis ke basis data.
 */
export function TripView({ status, route, trail, destination, siteName, steps }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const L = useRef<typeof import("leaflet") | null>(null);
  const map = useRef<import("leaflet").Map | null>(null);
  const truck = useRef<import("leaflet").Marker | null>(null);
  const done = useRef<import("leaflet").Polyline | null>(null);
  const raf = useRef<number | null>(null);
  const [road, setRoad] = useState<RoadRoute | null>(null);
  const [ready, setReady] = useState(false);
  // Pecahan demo 0 sampai 1, null bila demo tidak berjalan.
  const [demo, setDemo] = useState<number | null>(null);
  const [demoDone, setDemoDone] = useState(false);

  // Peta, sekali.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const lf = await import("leaflet");
      if (cancelled || !el.current || map.current) return;
      L.current = lf;
      const m = lf.map(el.current, { zoomControl: false, attributionControl: true }).setView([-6.9, 107.6], 9);
      m.attributionControl.setPrefix(false);
      // Satu set tile jalan. Mode gelap membalik warna lewat CSS (filter di panel tile), jadi jalan dan label tetap terbaca.
      lf.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Tiles &copy; Esri" }).addTo(m);
      map.current = m;
      setReady(true);
    })();
    return () => { cancelled = true; if (raf.current) cancelAnimationFrame(raf.current); map.current?.remove(); map.current = null; };
  }, []);

  // Rute jalan dari OSRM, jatuh ke garis lurus bila gagal.
  useEffect(() => {
    if (!route.origin || !route.destination) return;
    let off = false;
    fetchRoadRoute(route.origin, route.destination).then((r) => { if (!off) setRoad(r); });
    return () => { off = true; };
  }, [route.origin, route.destination]);

  // Posisi nyata: titik GPS terakhir, dipetakan ke rute. Sebelum berangkat di asal, setelah selesai di tujuan.
  const last = trail[trail.length - 1] ?? null;
  const realKm = (() => {
    if (!road) return 0;
    if (status === "COMPLETED") return road.totalKm;
    if (status === "STARTED" && last) return kmTravelled(road, last);
    return 0;
  })();
  const km = demo != null && road ? demo * road.totalKm : realKm;
  const total = road?.totalKm ?? 0;
  const remaining = Math.max(0, total - km);
  const pct = total ? Math.round((km / total) * 100) : 0;
  const etaMin = Math.round((remaining / SPEED_KMH) * 60);
  const arrived = demoDone || (demo == null && status === "COMPLETED");

  // Gambar rute, tujuan, dan penanda sekali per rute.
  useEffect(() => {
    const lf = L.current, m = map.current;
    if (!ready || !lf || !m || !road) return;
    const layer = lf.layerGroup().addTo(m);
    const css = getComputedStyle(document.documentElement);
    const blue = css.getPropertyValue("--chart-1").trim() || "currentColor", green = css.getPropertyValue("--chart-2").trim() || "currentColor";
    const pts = road.points.map((p) => [p.latitude, p.longitude] as [number, number]);
    lf.polyline(pts, { color: css.getPropertyValue("--background").trim() || "white", weight: 10, opacity: 0.85, lineCap: "round", lineJoin: "round" }).addTo(layer);
    lf.polyline(pts, { color: blue, weight: 6, opacity: 0.8, lineCap: "round", lineJoin: "round" }).addTo(layer);
    done.current = lf.polyline([], { color: green, weight: 6, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(layer);
    const d = road.points[road.points.length - 1];
    lf.marker([d.latitude, d.longitude], { icon: lf.divIcon({ className: "", html: `<div class="text-brand-red drop-shadow">${PIN}</div>`, iconSize: [22, 22], iconAnchor: [11, 22] }), interactive: false }).addTo(layer);
    const s0 = road.points[0];
    truck.current = lf.marker([s0.latitude, s0.longitude], {
      icon: lf.divIcon({ className: "", html: `<div class="grid size-9 place-items-center rounded-full border-2 border-white bg-chart-1 text-white shadow-lg">${TRUCK}</div>`, iconSize: [36, 36], iconAnchor: [18, 18] }), interactive: false, zIndexOffset: 1000,
    }).addTo(layer);
    m.fitBounds(pts, { padding: [36, 36] });
    return () => { layer.remove(); truck.current = null; done.current = null; };
  }, [ready, road]);

  // Gerakkan penanda dan jejak hijau tiap km berubah (data nyata atau frame demo).
  useEffect(() => {
    if (!road || !truck.current || !done.current) return;
    const p = pointAlong(road, km);
    truck.current.setLatLng([p.latitude, p.longitude]);
    done.current.setLatLngs(km > 0 ? slice(road, km) : []);
  }, [road, km]);

  const stop = useCallback(() => { if (raf.current) cancelAnimationFrame(raf.current); raf.current = null; setDemo(null); }, []);
  const run = useCallback(() => {
    if (raf.current) cancelAnimationFrame(raf.current);
    setDemoDone(false);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setDemo(1); setDemoDone(true); return; }
    const t0 = performance.now();
    const frame = (now: number) => {
      const f = Math.min(1, (now - t0) / DEMO_MS);
      setDemo(f);
      if (f < 1) raf.current = requestAnimationFrame(frame);
      else { raf.current = null; setDemoDone(true); }
    };
    setDemo(0);
    raf.current = requestAnimationFrame(frame);
  }, []);

  const lines = [
    { label: "Tugas diterima", at: steps.acceptedAt, done: !!steps.acceptedAt },
    { label: `Berangkat dari ${siteName}`, at: steps.startedAt, done: !!steps.startedAt },
    { label: "Tiba di tujuan", at: steps.endedAt, done: !!steps.endedAt || arrived },
  ];
  const running = demo != null && !demoDone;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative h-[42dvh] min-h-64 overflow-hidden rounded-xl border">
        <div ref={el} role="application" aria-label="Peta rute pengiriman" className="absolute inset-0 bg-muted dark:[&_.leaflet-tile-pane]:[filter:invert(1)_hue-rotate(180deg)_brightness(0.8)_contrast(0.95)]" />
        {demo != null ? (
          <span className="absolute top-3 left-3 z-[400] inline-flex items-center gap-1.5 rounded-full bg-background/95 px-3 py-1 text-xs font-medium shadow-md"><FlaskConical aria-hidden className="size-3.5 text-chart-3" />Mode demo</span>
        ) : null}
      </div>

      <Card className="gap-4 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-caption">{arrived ? "Status" : "Menuju"}</p>
            <p className="font-medium">{arrived ? "Tiba di tujuan" : destination ?? "Tujuan"}</p>
            {arrived ? <p className="text-caption">{destination}</p> : null}
          </div>
          {!arrived ? (
            <div className="text-right"><p className="text-caption">Tiba dalam</p><p className="text-stat tabular-nums">{road ? `${etaMin} mnt` : "-"}</p></div>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <MeterBar value={arrived ? 100 : pct} tone={arrived ? "success" : "info"} label={`Progres rute ${pct} persen`} />
          <div className="flex justify-between text-caption tabular-nums"><span>{arrived ? 100 : pct}%</span><span>{road ? (arrived ? "Sisa 0 km" : `Sisa ${remaining.toFixed(1)} km dari ${total.toFixed(0)} km`) : "Memuat rute"}</span></div>
        </div>

        <ol aria-label="Langkah pengiriman" className="flex flex-col">
          {lines.map((s, i) => (
            <li key={s.label} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-full border", s.done ? "border-success bg-success text-white" : "border-border")}>{s.done ? <Check className="size-2.5" /> : null}</span>
                {i < lines.length - 1 ? <span aria-hidden className={cn("w-px flex-1", s.done ? "bg-success" : "bg-border")} /> : null}
              </div>
              <div className="-mt-0.5 flex flex-1 items-start justify-between gap-2 pb-3">
                <p className={cn("text-sm", !s.done && "text-muted-foreground")}>{s.label}</p>
                <p className="text-caption tabular-nums">{s.at ? formatTime(s.at) : ""}</p>
              </div>
            </li>
          ))}
        </ol>

        {road ? (
          <div className="flex gap-2 border-t pt-3">
            {running ? (
              <button type="button" onClick={stop} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border text-sm font-medium hover:bg-muted"><Square aria-hidden className="size-4" />Berhenti</button>
            ) : (
              <button type="button" onClick={run} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border text-sm font-medium hover:bg-muted">
                {demoDone ? <RotateCcw aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}{demoDone ? "Ulangi demo" : "Demo perjalanan 5 detik"}
              </button>
            )}
            {demo != null && !running ? <button type="button" onClick={() => { stop(); setDemoDone(false); }} className="h-11 rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted">Tutup demo</button> : null}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
