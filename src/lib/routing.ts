import { distanceKm, type LatLng } from "@/lib/geo";

/**
 * Rute jalan dari OSRM (data OpenStreetMap). Dipanggil dari browser dengan koordinat site dan cabang saja.
 * Server demo publik OSRM tidak untuk produksi: untuk produksi pakai instance sendiri atau penyedia berbayar.
 * Bila gagal, jatuh ke garis lurus supaya peta dan simulasi tetap jalan.
 */
export type RoadRoute = { points: LatLng[]; cumKm: number[]; totalKm: number; durationMin: number | null; road: boolean };

const BASE = process.env.NEXT_PUBLIC_OSRM_URL ?? "https://router.project-osrm.org";
const cache = new Map<string, Promise<RoadRoute>>();

function build(points: LatLng[], durationMin: number | null, road: boolean): RoadRoute {
  const cumKm = [0];
  for (let i = 1; i < points.length; i++) cumKm.push(cumKm[i - 1] + distanceKm(points[i - 1], points[i]));
  return { points, cumKm, totalKm: cumKm[cumKm.length - 1], durationMin, road };
}

export function fetchRoadRoute(a: LatLng, b: LatLng): Promise<RoadRoute> {
  const key = `${a.latitude.toFixed(4)},${a.longitude.toFixed(4)};${b.latitude.toFixed(4)},${b.longitude.toFixed(4)}`;
  let p = cache.get(key);
  if (!p) {
    p = (async () => {
      try {
        const url = `${BASE}/route/v1/driving/${a.longitude},${a.latitude};${b.longitude},${b.latitude}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(String(res.status));
        const j = await res.json();
        const r = j.routes?.[0];
        if (!r?.geometry?.coordinates?.length) throw new Error("kosong");
        const pts = (r.geometry.coordinates as [number, number][]).map(([lng, lat]) => ({ latitude: lat, longitude: lng }));
        return build(pts, typeof r.duration === "number" ? r.duration / 60 : null, true);
      } catch {
        return build([a, b], null, false);
      }
    })();
    cache.set(key, p);
  }
  return p;
}

/** Titik pada rute setelah menempuh `km` dari awal. */
export function pointAlong(route: RoadRoute, km: number): LatLng {
  const k = Math.max(0, Math.min(route.totalKm, km));
  let i = 1;
  while (i < route.cumKm.length - 1 && route.cumKm[i] < k) i++;
  const span = route.cumKm[i] - route.cumKm[i - 1] || 1;
  const f = (k - route.cumKm[i - 1]) / span;
  const a = route.points[i - 1], b = route.points[i];
  return { latitude: a.latitude + (b.latitude - a.latitude) * f, longitude: a.longitude + (b.longitude - a.longitude) * f };
}

/** Jarak yang sudah ditempuh sepanjang rute untuk posisi tertentu (titik rute terdekat). */
export function kmTravelled(route: RoadRoute, pos: LatLng): number {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < route.points.length; i++) {
    const d = distanceKm(route.points[i], pos);
    if (d < bestD) { bestD = d; best = i; }
  }
  return route.cumKm[best];
}

/** Bagian rute dari awal sampai titik rute terdekat ke `pos`. Dipakai untuk jejak yang mengikuti jalan. */
export function routeUntil(route: RoadRoute, pos: LatLng): LatLng[] {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < route.points.length; i++) {
    const d = distanceKm(route.points[i], pos);
    if (d < bestD) { bestD = d; best = i; }
  }
  return route.points.slice(0, best + 1);
}
