"use client";

import "leaflet/dist/leaflet.css";
import { Package, PanelLeftClose, PanelLeftOpen, Phone, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { MeterBar } from "@/components/ds/meter-bar";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { FleetVehicle } from "@/features/delivery/types";
import { formatNumber, formatTime } from "@/lib/format";
import { fetchRoadRoute, kmTravelled, pointAlong, routeUntil, type RoadRoute } from "@/lib/routing";
import { cn } from "@/lib/utils";

const POLL_MS = 5000;
/** Lokasi diambil tiap 5 menit, jadi tanpa titik baru lebih dari 12 menit dianggap tanpa sinyal. */
const STALE_MIN = 12;
const CENTER: [number, number] = [-6.9, 107.6];

type UiState = "running" | "stale" | "waiting" | "done";
const STATE_LABEL: Record<UiState, string> = { running: "Berjalan", stale: "Tanpa sinyal", waiting: "Menunggu berangkat", done: "Selesai" };
const DOT: Record<UiState, string> = { running: "bg-success", stale: "bg-warning", waiting: "bg-muted-foreground", done: "bg-primary" };
const TEXT: Record<UiState, string> = { running: "text-success", stale: "text-warning", waiting: "text-muted-foreground", done: "text-primary" };

function uiState(v: FleetVehicle): UiState {
  if (v.status === "COMPLETED") return "done";
  if (v.status !== "STARTED") return "waiting";
  if (!v.position) return "stale";
  return Date.now() - new Date(v.position.recordedAt).getTime() > STALE_MIN * 60_000 ? "stale" : "running";
}

const TRUCK = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>';

export function LiveMap({ initial, generatedAt }: { initial: FleetVehicle[]; generatedAt: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selectedPlate = params.get("vehicle");
  const selectedShipment = params.get("shipment");
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const fitted = useRef(false);
  const [ready, setReady] = useState(false);
  const [fleet, setFleet] = useState(initial);
  const [routes, setRoutes] = useState<Record<string, RoadRoute>>({});
  const [tab, setTab] = useState<"all" | UiState>("all");
  const [q, setQ] = useState("");
  const [updated, setUpdated] = useState(generatedAt);
  const [error, setError] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(true);

  const states = useMemo(() => new Map(fleet.map((v) => [v.shipmentId, uiState(v)])), [fleet]);
  const counts = useMemo(() => {
    const c = { all: fleet.length, running: 0, stale: 0, waiting: 0, done: 0 };
    for (const s of states.values()) c[s] += 1;
    return c;
  }, [fleet, states]);
  const shown = fleet.filter((v) => (tab === "all" || states.get(v.shipmentId) === tab)
    && `${v.plateNumber} ${v.driverName} ${v.destinationName} ${v.soNumber}`.toLowerCase().includes(q.trim().toLowerCase()));
  const isSel = (v: FleetVehicle) => (selectedShipment ? v.shipmentId === selectedShipment : v.plateNumber === selectedPlate);
  const selected = fleet.find(isSel) ?? null;

  function select(v: FleetVehicle | null) {
    router.replace(v ? `${pathname}?vehicle=${encodeURIComponent(v.plateNumber)}&shipment=${v.shipmentId}` : pathname, { scroll: false });
  }

  // Peta, sekali.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el.current || mapRef.current) return;
      leafletRef.current = L;
      const map = L.map(el.current, { zoomControl: false }).setView(CENTER, 9);
      L.control.zoom({ position: "bottomleft" }).addTo(map);
      map.attributionControl.setPrefix(false);
      // Satu set tile jalan. Mode gelap membalik warna lewat CSS (filter di panel tile), jadi jalan dan label tetap terbaca.
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Tiles &copy; Esri" }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setReady(true);
    })();
    return () => { cancelled = true; mapRef.current?.remove(); mapRef.current = null; };
  }, []);

  // Peta menyesuaikan ukuran setelah daftar dibuka atau ditutup.
  useEffect(() => { const t = setTimeout(() => mapRef.current?.invalidateSize(), 50); return () => clearTimeout(t); }, [listOpen]);

  // Rute jalan untuk setiap kendaraan yang punya asal dan tujuan.
  useEffect(() => {
    for (const v of fleet) {
      if (!v.origin || !v.destination || routes[v.shipmentId]) continue;
      fetchRoadRoute(v.origin, v.destination).then((r) => setRoutes((cur) => (cur[v.shipmentId] ? cur : { ...cur, [v.shipmentId]: r })));
    }
  }, [fleet, routes]);

  // Gambar ulang saat data, rute, atau pilihan berubah.
  useEffect(() => {
    const L = leafletRef.current, layer = layerRef.current, map = mapRef.current;
    if (!ready || !L || !layer || !map) return;
    layer.clearLayers();
    const css = getComputedStyle(document.documentElement);
    const primary = css.getPropertyValue("--chart-1").trim() || "currentColor";
    const success = css.getPropertyValue("--success").trim() || primary;
    const pts: [number, number][] = [];
    for (const v of fleet) {
      const st = states.get(v.shipmentId) ?? "waiting";
      const isSelected = isSel(v);
      const rt = routes[v.shipmentId];
      if (rt && (isSelected || st !== "done")) {
        L.polyline(rt.points.map((p) => [p.latitude, p.longitude] as [number, number]), { color: primary, weight: isSelected ? 6 : 4, opacity: isSelected ? 0.55 : 0.35, dashArray: rt.road ? undefined : "6 8" }).addTo(layer);
      }
      // Jejak mengikuti jalan: bagian rute sampai posisi kendaraan. Tanpa rute jalan, pakai titik GPS apa adanya.
      const trail = rt?.road && v.position ? routeUntil(rt, v.position) : v.trail;
      if (trail.length > 1 && (isSelected || st === "running" || st === "stale")) {
        L.polyline(trail.map((p) => [p.latitude, p.longitude] as [number, number]), { color: success, weight: isSelected ? 6 : 4, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(layer);
      }
      const raw = st === "running" || st === "stale" ? v.position : st === "done" ? v.destination : v.origin;
      // Penanda menempel ke jalan agar sejajar dengan garis rute.
      const at = raw && rt?.road && (st === "running" || st === "stale") ? pointAlong(rt, kmTravelled(rt, raw)) : raw;
      if (!at) continue;
      const icon = L.divIcon({
        className: "",
        html: `<div class="grid size-8 place-items-center rounded-full border-2 border-background text-white shadow-md ${DOT[st]} ${isSelected ? "ring-4 ring-primary/30 scale-110" : ""}">${TRUCK}</div>`,
        iconSize: [32, 32], iconAnchor: [16, 16],
      });
      L.marker([at.latitude, at.longitude], { icon, keyboard: true, title: v.plateNumber }).on("click", () => select(v)).addTo(layer);
      pts.push([at.latitude, at.longitude]);
      if (isSelected) map.flyTo([at.latitude, at.longitude], Math.max(map.getZoom(), 11), { duration: 0.6 });
    }
    if (!selected && pts.length && !fitted.current) { map.fitBounds(pts, { padding: [60, 60], maxZoom: 12 }); fitted.current = true; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fleet, routes, selectedPlate, selectedShipment, states]);

  // Polling.
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const res = await fetch("/api/v1/fleet", { cache: "no-store" });
        const j = await res.json();
        if (stop) return;
        if (!res.ok) throw new Error(j?.error?.message ?? "Gagal memuat posisi");
        setFleet(j.data); setUpdated(new Date().toISOString()); setError(null);
      } catch (e) { if (!stop) setError(e instanceof Error ? e.message : "Gagal memuat posisi"); }
    };
    const t = setInterval(tick, POLL_MS);
    return () => { stop = true; clearInterval(t); };
  }, []);

  const TABS: ["all" | UiState, string][] = [["all", "Semua"], ["running", "Berjalan"], ["stale", "Tanpa sinyal"], ["waiting", "Menunggu"], ["done", "Selesai"]];

  return (
    <div className={cn("grid gap-4 lg:h-[calc(100dvh-6.5rem)] lg:min-h-[32rem]", listOpen ? "lg:grid-cols-[24rem_1fr]" : "lg:grid-cols-1")}>
      {/* Daftar kendaraan */}
      <Card className={cn("order-2 min-h-0 min-w-0 gap-3 overflow-hidden px-0 py-4 max-lg:max-h-[32rem] lg:order-1", !listOpen && "hidden")}>
        <div className="flex items-start justify-between gap-2 px-(--card-spacing)">
          <div className="min-w-0">
            <h1 className="text-h1">Peta langsung</h1>
            <p className="text-caption">Diperbarui {formatTime(updated)}. Lokasi diambil tiap 5 menit{error ? `. ${error}` : ""}</p>
          </div>
          <button type="button" onClick={() => setListOpen(false)} aria-label="Tutup daftar kendaraan" title="Tutup daftar" className="hidden size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted lg:grid"><PanelLeftClose aria-hidden className="size-4" /></button>
        </div>
        <div className="mx-(--card-spacing) flex items-center gap-2">
          <Select value={tab} onValueChange={(v) => setTab((v ?? "all") as "all" | UiState)} items={TABS.map(([id, label]) => ({ value: id, label: `${label} (${counts[id]})` }))}>
            <SelectTrigger aria-label="Filter status" className="w-40 shrink-0"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TABS.map(([id, label]) => <SelectItem key={id} value={id}>{label} ({counts[id]})</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="relative min-w-0 flex-1">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kendaraan" aria-label="Cari kendaraan" className="pl-9" />
          </div>
        </div>
        <ul className="min-h-0 flex-1 divide-y overflow-y-auto border-t">
          {shown.length === 0 ? <li className="p-6 text-center text-sm text-muted-foreground">Tidak ada kendaraan.</li> : shown.map((v) => {
            const st = states.get(v.shipmentId) ?? "waiting";
            const active = isSel(v);
            const rt = routes[v.shipmentId];
            const pct = rt && v.position && st !== "done" ? Math.round((kmTravelled(rt, v.position) / (rt.totalKm || 1)) * 100) : v.progress;
            return (
              <li key={v.shipmentId}>
                <button type="button" onClick={() => select(active ? null : v)} aria-pressed={active}
                  className={cn("flex w-full items-start gap-3 px-(--card-spacing) py-3 text-left transition-colors hover:bg-muted/60", active && "bg-muted")}>
                  <span className={cn("mt-0.5 grid size-10 shrink-0 place-items-center rounded-full text-xs font-semibold text-white", DOT[st])}>{v.plateNumber.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2"><span className="font-medium">{v.plateNumber}</span>
                      <span className={cn("flex items-center gap-1.5 text-caption", TEXT[st])}><span aria-hidden className={cn("size-1.5 rounded-full", DOT[st])} />{STATE_LABEL[st]}</span></span>
                    <span className="block truncate text-caption">{v.driverName}, ke {v.destinationName}</span>
                    <span className="flex items-center justify-between text-caption">
                      <span>{v.etaAt ? `Tiba ${formatTime(v.etaAt)}` : v.status === "COMPLETED" && v.endedAt ? `Selesai ${formatTime(v.endedAt)}` : "Belum berangkat"}</span>
                      <span className="tabular-nums">{pct}%</span></span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      {/* Peta dan panel detail */}
      <div className="relative order-1 min-h-[26rem] overflow-hidden rounded-xl border lg:order-2 lg:min-h-0">
        <div ref={el} role="application" aria-label="Peta posisi armada" className="absolute inset-0 bg-muted dark:[&_.leaflet-tile-pane]:[filter:invert(1)_hue-rotate(180deg)_brightness(0.8)_contrast(0.95)]" />
        {!listOpen ? (
          <button type="button" onClick={() => setListOpen(true)} aria-label="Buka daftar kendaraan" className="absolute top-3 left-3 z-[400] hidden items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm shadow-md hover:bg-muted lg:flex"><PanelLeftOpen aria-hidden className="size-4" />Daftar kendaraan <span className="text-caption tabular-nums">{counts.all}</span></button>
        ) : null}
        <ul aria-label="Legenda" className="absolute bottom-3 left-16 z-[400] flex flex-wrap gap-x-3 gap-y-1 rounded-lg border bg-background/90 px-3 py-2 text-caption backdrop-blur">
          {(Object.keys(STATE_LABEL) as UiState[]).map((s) => <li key={s} className="flex items-center gap-1.5"><span aria-hidden className={cn("size-2 rounded-full", DOT[s])} />{STATE_LABEL[s]}</li>)}
        </ul>
        {selected ? <DetailPanel v={selected} st={states.get(selected.shipmentId) ?? "waiting"} route={routes[selected.shipmentId]} onClose={() => select(null)} /> : null}
      </div>
    </div>
  );
}

function DetailPanel({ v, st, route, onClose }: { v: FleetVehicle; st: UiState; route?: RoadRoute; onClose: () => void }) {
  const travelled = route && v.position ? kmTravelled(route, v.position) : null;
  const totalKm = route?.totalKm ?? v.totalKm;
  const remaining = st === "done" ? 0 : travelled != null && route ? Math.max(0, route.totalKm - travelled) : v.remainingKm;
  const pct = st === "done" ? 100 : totalKm && remaining != null ? Math.max(0, Math.min(100, Math.round((1 - remaining / totalKm) * 100))) : v.progress;
  const speed = v.position?.speedKmh && v.position.speedKmh > 5 ? v.position.speedKmh : 40;
  // ETA dari waktu titik terakhir, bukan jam sekarang, supaya konsisten untuk simulasi.
  const eta = st === "running" || st === "stale"
    ? (remaining != null && v.position ? new Date(new Date(v.position.recordedAt).getTime() + (remaining / speed) * 3600_000).toISOString() : v.etaAt)
    : null;
  const initials = v.driverName.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const stats: [string, string][] = [
    ["Tiba", eta ? formatTime(eta) : "-"],
    ["Sisa", remaining == null ? "-" : `${remaining.toFixed(1)} km`],
    ["Kecepatan", v.position?.speedKmh == null ? "-" : `${Math.round(v.position.speedKmh)} km/j`],
  ];
  const where = st === "done" ? `Tiba di ${v.destinationName}` : st === "waiting" ? `Akan menuju ${v.destinationName}` : `Menuju ${v.destinationName}`;

  return (
    <aside aria-label={`Detail ${v.plateNumber}`} className="absolute inset-x-3 top-3 z-[500] flex max-h-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-xl border bg-background shadow-lg sm:left-auto sm:w-80">
      <header className="flex items-start justify-between gap-2 px-4 pt-4">
        <div className="min-w-0">
          <h2 className="text-h2">{v.plateNumber}</h2>
          <p className={cn("flex items-center gap-1.5 whitespace-nowrap text-caption", TEXT[st])}><span aria-hidden className={cn("size-1.5 rounded-full", DOT[st])} />{STATE_LABEL[st]}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup detail" className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted"><X aria-hidden className="size-4" /></button>
      </header>

      <div className="flex flex-col gap-4 overflow-y-auto p-4">
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium">{initials}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{v.driverName}</p><p className="truncate text-caption">{v.vehicleType ?? "Driver"}</p></div>
          {v.driverPhone ? <a href={`tel:${v.driverPhone}`} aria-label={`Telepon ${v.driverName}`} className="grid size-9 place-items-center rounded-lg border hover:bg-muted"><Phone aria-hidden className="size-4" /></a> : null}
        </div>

        <div className="flex items-center gap-3 rounded-lg bg-muted/60 px-3 py-2">
          <Package aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1"><p className="text-caption">Muatan</p><p className="truncate text-sm font-medium">{v.skuName}</p></div>
          <p className="shrink-0 text-sm font-medium tabular-nums">{formatNumber(v.quantity)} {v.unit === "Liter" ? "L" : v.unit}</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <p className="text-sm">{where}</p>
          <MeterBar value={pct} tone={st === "stale" ? "warning" : st === "done" ? "info" : "success"} label={`Progres rute ${pct} persen`} />
          <p className="text-caption tabular-nums">{pct}%{totalKm ? ` dari ${totalKm.toFixed(0)} km` : ""}</p>
        </div>

        <dl className="grid grid-cols-3 gap-2 text-sm">
          {stats.map(([l, val]) => <div key={l}><dt className="text-caption">{l}</dt><dd className="font-medium">{val}</dd></div>)}
        </dl>
        {route && !route.road ? <p className="text-caption">Rute jalan tidak tersedia, jarak garis lurus.</p> : null}
      </div>
    </aside>
  );
}
