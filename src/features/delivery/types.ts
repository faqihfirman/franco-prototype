export type ShipmentStatus = "ASSIGNED" | "ACCEPTED" | "STARTED" | "COMPLETED";

export type ShipmentRow = {
  id: string; salesOrderId: string; soNumber: string; poNumber: string; status: ShipmentStatus;
  clientName: string; siteName: string; destination: string | null; skuName: string;
  quantity: number; unit: string; transporterId: string; transporterName: string;
  driverId: string; driverName: string; vehicleId: string; plateNumber: string;
  acceptedAt: string | null; startedAt: string | null; endedAt: string | null;
  bastId: string | null;
};
export type ShipmentFilter = { status?: ShipmentStatus; page?: number; pageSize?: number };

export type PendingAssignment = {
  salesOrderId: string; soNumber: string; poNumber: string; clientName: string; siteName: string;
  destination: string | null; skuName: string; quantity: number; unit: string; doDocumentId: string;
};
export type AssignOptions = {
  drivers: { id: string; name: string }[];
  vehicles: { id: string; plateNumber: string; capacityLiter: number | null }[];
};

export type AssignInput = { salesOrderId: string; driverId: string; vehicleId: string };
export type FinishInput = {
  shipmentId: string; amountShipped?: number; amountReceived?: number; receiverName?: string;
};
export type LocationInput = {
  shipmentId: string; latitude: number; longitude: number; speedKmh?: number | null;
  /** Hanya untuk mode simulasi: waktu virtual titik ini (ISO). Diabaikan bila `simulated` bukan true. */
  recordedAt?: string; simulated?: boolean;
};

export type TrackPoint = { latitude: number; longitude: number; speedKmh: number | null; recordedAt: string };
export type FleetPosition = {
  shipmentId: string; soNumber: string; plateNumber: string; driverName: string; status: ShipmentStatus;
  latitude: number; longitude: number; speedKmh: number | null; recordedAt: string; trail: TrackPoint[];
};

export type GeoPoint = { latitude: number; longitude: number };
export type RoutePoints = { origin: GeoPoint | null; destination: GeoPoint | null };

/** Satu kendaraan di peta live: posisi, progres rute, dan perkiraan tiba. */
export type FleetVehicle = {
  shipmentId: string; soNumber: string; status: ShipmentStatus; plateNumber: string; vehicleType: string | null;
  driverName: string; driverPhone: string | null; transporterName: string; clientName: string;
  skuName: string; quantity: number; unit: string; siteName: string; origin: GeoPoint | null;
  destinationName: string; destinationAddress: string | null; destination: GeoPoint | null;
  startedAt: string | null; endedAt: string | null;
  position: (GeoPoint & { speedKmh: number | null; recordedAt: string }) | null;
  trail: TrackPoint[];
  /** 0 sampai 100, dari jarak tersisa terhadap jarak total (garis lurus). */
  progress: number; totalKm: number | null; remainingKm: number | null;
  /** Perkiraan tiba (ISO) dari kecepatan rata-rata, atau 40 km/jam bila belum bergerak. */
  etaAt: string | null;
  /** Riwayat proses driver dari audit log, berurutan. */
  steps: { status: ShipmentStatus; at: string }[];
  /** Status BAST setelah pengiriman selesai. */
  bast: { number: string; signed: boolean } | null;
};

/** Capaian singkat driver, dihitung dari pengiriman selesai (tanpa tabel baru). */
export type DriverSummary = {
  today: number; month: number; total: number;
  /** Total liter pengiriman selesai bulan berjalan dan seluruhnya. */
  litersMonth: number; litersTotal: number;
  /** Jumlah client berbeda yang pernah diantar. */
  clients: number;
  /** Tugas yang belum selesai menurut status. */
  active: { assigned: number; accepted: number; started: number };
  /** Jumlah pengiriman selesai per hari, Senin sampai Minggu minggu berjalan (WIB). */
  week: { date: string; count: number; today: boolean }[];
};
