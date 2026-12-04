import type { PoListRow } from "@/features/ordering/types";

export type PoSearchRow = PoListRow & { progress: "PO" | "SO" | "LO" | "DO" | "KIRIM" | "BAST" | "SELESAI" };

export type TraceNode = {
  kind: "PO" | "SO" | "LO" | "SPP" | "DO" | "SHIPMENT" | "BAST" | "SIGNATURE" | "OCR" | "STOCK" | "INVOICE";
  id: string; label: string; status: string | null; at: string | null; detail: string | null;
};
export type TraceResult = {
  po: { id: string; poNumber: string; status: string; clientName: string };
  salesOrders: { id: string; soNumber: string; nodes: TraceNode[] }[];
  audit: { entityType: string; entityId: string; fromStatus: string | null; toStatus: string; actorName: string; note: string | null; createdAt: string }[];
};
export type TraceInput = { poNumber?: string; poId?: string; shipmentId?: string };

export type DashboardSummary = {
  role: string;
  poByStatus: Record<string, number>;
  soByStatus: Record<string, number>;
  shipmentsActive: number;
  shipmentsToday: number;
  lowStockCount: number;
  ocrFailedCount: number;
  pendingSignatureCount: number;
  invoiceDraftCount: number;
  invoiceUnpaidTotal: number;
};

// ---------- Dashboard interaktif ----------
export type RangeKey = "7" | "30" | "90" | "180" | "ytd" | "custom";
export type DashboardFilter = { range?: string; from?: string; to?: string; siteId?: string; clientId?: string };

export type KpiPair = { value: number | null; prev: number | null };
export type TrendPoint = { date: string; orders: number; volume: number; prevOrders: number; prevVolume: number };
export type FunnelStage = { key: string; label: string; count: number; stuck: number; href: string };
export type RecentPo = { id: string; poNumber: string; date: string; client: string; status: string; value: number };
export type RankRow = { id: string; name: string; value: number; href: string | null };

export type DashboardData = {
  role: string;
  range: RangeKey;
  from: string;
  to: string;
  prevFrom: string;
  prevTo: string;
  /** Nama deret "orders" di tren: PO masuk, atau pengiriman dimulai untuk Transportir. */
  ordersLabel: string;
  kpi: {
    orders: KpiPair;
    /** Nilai order (Rp). Untuk Transportir: nilai tarif OAT dari pengiriman yang BAST-nya ditandatangani. */
    value: KpiPair;
    volume: KpiPair;
    /** Persen PO selesai dari PO tidak dibatalkan. Null untuk Transportir. */
    completion: KpiPair;
    /** Rata-rata jam dari PO diajukan sampai BAST ditandatangani. Null untuk Transportir. */
    cycleHours: KpiPair;
  };
  trend: TrendPoint[];
  funnel: { title: string; stages: FunnelStage[] };
  bySite: RankRow[];
  bySkuGroup: RankRow[];
  topClients: RankRow[];
  /** Jumlah PO per status pada periode (kosong untuk Transportir). */
  poStatusMix: Record<string, number>;
  recentPo: RecentPo[];
  ops: {
    soAwaitingLo: number;
    loAwaitingDoc: number;
    awaitingAssign: number;
    /** Ambang hari tanpa aktivitas untuk penanda macet. */
    stuckDays: number;
  };
  summary: DashboardSummary;
};
