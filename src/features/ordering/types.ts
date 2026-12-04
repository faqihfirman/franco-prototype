export type PoStatus = "SUBMITTED" | "VERIFIED" | "PROCESSING" | "COMPLETED" | "CANCELLED";
export type SoStatus = "CREATED" | "LOADED" | "COMPLETED" | "CANCELLED";
export type OrderChannel = "DIGITAL" | "MANUAL";

export type PoFilter = {
  status?: PoStatus;
  /** ISO date (YYYY-MM-DD) pada po_date. */
  from?: string;
  to?: string;
  clientId?: string;
  siteId?: string;
  /** Cari po_number, nama client, atau nama cabang. */
  q?: string;
  page?: number;
  pageSize?: number;
};

export type PoListRow = {
  id: string; poNumber: string; poDate: string; status: PoStatus; orderChannel: OrderChannel;
  clientId: string; clientName: string; branchName: string; siteId: string; siteName: string;
  itemCount: number; totalQuantity: number; soCount: number;
};

export type PoItemRow = {
  id: string; skuId: string; skuCode: string; skuName: string; quantity: number; unit: string;
  unitPrice: number | null;
  /** Id SO bila sudah dipecah, null bila belum. */
  salesOrderId: string | null;
};

export type SoSummary = {
  id: string; soNumber: string; status: SoStatus; siteId: string; siteName: string;
  transporterId: string; transporterName: string; poId: string; poNumber: string;
  clientId: string; clientName: string; skuName: string; quantity: number; unit: string;
  shipmentStatus: string | null;
};

export type PoDetail = PoListRow & {
  transactionType: string | null; branchId: string; recipientName: string | null;
  recipientPhone: string | null; recipientAddress: string | null; notes: string | null;
  verifiedAt: string | null; verifiedByName: string | null; createdByName: string;
  items: PoItemRow[]; salesOrders: SoSummary[];
};

export type SoItemRow = {
  id: string; poItemId: string; skuName: string; quantity: number; unit: string;
  unitPrice: number; oatPrice: number;
};
export type SoDetail = SoSummary & { items: SoItemRow[]; poDate: string };

export type PoFormData = {
  /** Client yang dipakai (dari sesi untuk CLIENT; daftar untuk FOREMAN). */
  clients: { id: string; name: string }[];
  branches: { id: string; clientId: string; name: string; address: string | null }[];
  sites: { id: string; code: string; name: string }[];
  skus: { id: string; code: string; name: string; unit: string; category: string; currentPrice: number | null }[];
};

export type PoItemInput = { skuId: string; quantity: number };
export type CreatePoInput = {
  /** Wajib untuk FOREMAN (pesanan manual). Diabaikan untuk CLIENT (dari sesi). */
  clientId?: string;
  clientBranchId: string;
  siteId: string;
  poNumber?: string;
  poDate?: string;
  recipientName?: string | null;
  recipientPhone?: string | null;
  recipientAddress?: string | null;
  notes?: string | null;
  items: PoItemInput[];
};
export type UpdatePoInput = Omit<CreatePoInput, "clientId" | "poNumber"> & { id: string };

export type SplitGroup = { siteId?: string; transporterId: string; poItemIds: string[] };
export type SplitToSoInput = { poId: string; groups: SplitGroup[] };

export type SoFilter = { status?: SoStatus; poId?: string; q?: string; page?: number; pageSize?: number };

/** Ringkasan SO untuk dipakai modul lain (inventory, documents, delivery, billing). */
export type SoCore = {
  id: string; soNumber: string; status: SoStatus; poId: string; poNumber: string; poDate: string;
  siteId: string; transporterId: string; clientId: string; skuId: string; skuName: string;
  quantity: number; unit: string; destination: string | null;
};
