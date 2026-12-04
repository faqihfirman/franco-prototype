"use client";

import { MapPin, Navigation } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import type { GeoPoint, RoutePoints } from "@/features/delivery/types";
import { formatTime } from "@/lib/format";
import { fetchRoadRoute, pointAlong, type RoadRoute } from "@/lib/routing";

/** Interval pengambilan lokasi: 5 menit. */
const INTERVAL_MIN = 5;
const REAL_MS = INTERVAL_MIN * 60_000;
/** Simulasi: satu titik 5 menit dikirim tiap 5 detik nyata (waktu dipercepat 60 kali). */
const SIM_MS = 5_000;
const SIM_SPEED_KMH = 40;
const FALLBACK: GeoPoint = { latitude: -6.9175, longitude: 107.6191 };

async function send(shipmentId: string, p: GeoPoint, speedKmh: number | null, sim?: { recordedAt: string }) {
  const res = await fetch(`/api/v1/shipments/${shipmentId}/location`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ latitude: p.latitude, longitude: p.longitude, speedKmh, ...(sim ? { simulated: true, recordedAt: sim.recordedAt } : {}) }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error?.message ?? "Gagal mengirim lokasi");
}

/**
 * Mengirim lokasi tiap 5 menit. Mode simulasi berjalan di sepanjang jalan dari site ke tujuan:
 * tiap titik mewakili 5 menit perjalanan dan dikirim tiap 5 detik agar bisa ditonton.
 */
export function LocationTracker({ shipmentId, route }: { shipmentId: string; route: RoutePoints }) {
  const [sim, setSim] = useState(false);
  const [status, setStatus] = useState("Menunggu lokasi");
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const last = useRef<{ p: GeoPoint; speed: number | null } | null>(null);
  const noGps = typeof navigator !== "undefined" && !("geolocation" in navigator);

  // GPS asli: kirim titik pertama segera, lalu tiap 5 menit.
  useEffect(() => {
    if (sim || !("geolocation" in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => { last.current = { p: { latitude: pos.coords.latitude, longitude: pos.coords.longitude }, speed: pos.coords.speed == null ? null : pos.coords.speed * 3.6 }; setError(null); },
      (e) => setError(e.code === 1 ? "Izin lokasi ditolak. Aktifkan di pengaturan peramban, atau pakai mode simulasi." : "Lokasi belum tersedia."),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    let first = true;
    const push = async () => {
      const l = last.current;
      if (!l) return;
      try { await send(shipmentId, l.p, l.speed); setStatus(`Lokasi terkirim ${formatTime(new Date().toISOString())}`); first = false; }
      catch (e) { setStatus(e instanceof Error ? e.message : "Gagal mengirim lokasi"); }
    };
    const warm = setInterval(() => { if (first && last.current) { void push(); } }, 2000);
    const t = setInterval(push, REAL_MS);
    return () => { navigator.geolocation.clearWatch(id); clearInterval(t); clearInterval(warm); };
  }, [sim, shipmentId]);

  // Simulasi: titik demi titik di sepanjang jalan, waktu virtual maju 5 menit per titik.
  useEffect(() => {
    if (!sim) return;
    let stop = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    (async () => {
      const a = route.origin ?? FALLBACK;
      const b = route.destination ?? { latitude: a.latitude + 0.2, longitude: a.longitude + 0.2 };
      const rt: RoadRoute = await fetchRoadRoute(a, b);
      if (stop) return;
      const stepKm = (SIM_SPEED_KMH * INTERVAL_MIN) / 60;
      const steps = Math.max(1, Math.ceil(rt.totalKm / stepKm));
      const t0 = Date.now();
      let k = 0;
      setProgress(rt.road ? "Rute mengikuti jalan" : "Rute jalan tidak tersedia, memakai garis lurus");
      const tick = async () => {
        k += 1;
        const km = Math.min(rt.totalKm, k * stepKm);
        const p = pointAlong(rt, km);
        const virtual = new Date(t0 + k * INTERVAL_MIN * 60_000).toISOString();
        try {
          await send(shipmentId, p, SIM_SPEED_KMH, { recordedAt: virtual });
          setStatus(`Titik ${k} dari ${steps} terkirim, waktu simulasi ${formatTime(virtual)}`);
        } catch (e) { setStatus(e instanceof Error ? e.message : "Gagal mengirim lokasi"); }
        if (k >= steps && timer) { clearInterval(timer); setProgress("Simulasi sampai di tujuan. Tekan Selesai untuk menerbitkan BAST."); }
      };
      void tick();
      timer = setInterval(tick, SIM_MS);
    })();
    return () => { stop = true; if (timer) clearInterval(timer); };
  }, [sim, route, shipmentId]);

  return (
    <Card className="gap-3 p-4">
      <div className="flex items-center gap-2"><Navigation aria-hidden className="size-4 text-primary" /><p className="text-h2">Pelacakan lokasi</p></div>
      <p className="text-caption">Lokasi diambil tiap {INTERVAL_MIN} menit.</p>
      <p className="flex items-center gap-1.5 text-sm"><MapPin aria-hidden className="size-4 text-muted-foreground" />{status}</p>
      {progress ? <p className="text-caption">{progress}</p> : null}
      {!sim && noGps ? <p role="alert" className="text-sm text-warning">Perangkat tidak mendukung GPS. Pakai mode simulasi.</p> : null}
      {error ? <p role="alert" className="text-sm text-warning">{error}</p> : null}
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" checked={sim} onChange={(e) => { setStatus("Menunggu lokasi"); setProgress(null); setSim(e.target.checked); }} className="size-5 accent-primary" />
        Mode simulasi (waktu dipercepat 60 kali)
      </label>
    </Card>
  );
}
