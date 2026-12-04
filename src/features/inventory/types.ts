export type StockRow = {
  stockBalanceId: string; siteId: string; siteName: string; skuId: string; skuCode: string;
  skuName: string; unit: string;
  /** Saldo resmi (stock_balance.quantity). */
  saldo: number;
  /** LO ISSUED yang BAST-nya belum SIGNED. */
  dialokasikan: number;
  /** saldo - dialokasikan. Dipakai untuk penanda di bawah minimum. */
  tersedia: number;
  minQuantity: number; capacity: number | null; belowMin: boolean;
};
export type StockFilter = { siteId?: string; skuId?: string };

export type LoStatus = "DRAFT" | "ISSUED" | "CANCELLED";
export type LoRow = {
  documentId: string; docNumber: string; docDate: string; status: LoStatus; salesOrderId: string;
  soNumber: string; poNumber: string; siteId: string; siteName: string; skuName: string;
  quantity: number; unit: string; issuedByName: string; stockCheckedAt: string | null;
};
export type LoFilter = { status?: LoStatus; siteId?: string; salesOrderId?: string; page?: number; pageSize?: number };

export type IssueLoInput = { salesOrderId: string; quantity?: number };
export type CancelLoInput = { documentId: string; note: string };

export type ReconcileRow = {
  stockBalanceId: string; siteName: string; skuName: string; saldo: number;
  netMovement: number; selisih: number;
};
export type MovementRow = {
  id: string; movementType: "IN" | "OUT"; quantity: number; balanceAfter: number;
  bastDocumentId: string | null; notes: string | null; createdAt: string;
};

export type SoAwaitingLo = { id: string; soNumber: string; poNumber: string; skuName: string; quantity: number; unit: string; siteName: string };
