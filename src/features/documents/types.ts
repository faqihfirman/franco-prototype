export type DocType = "LO" | "SPP" | "DO" | "BAST";
export type DocStatus = "DRAFT" | "ISSUED" | "CANCELLED";
export type SignatureStatus = "PENDING" | "SIGNED" | "FAILED";
export type FileSource = "DRIVER_UPLOAD" | "FOREMAN_UPLOAD" | "SYSTEM_GENERATED";

export type DocFileRow = {
  id: string; documentId: string; fileName: string; fileUrl: string; mimeType: string | null;
  fileSizeBytes: number | null; source: FileSource; uploadedAt: string;
  ocrStatus: string | null;
};
export type SignatureRow = {
  id: string; status: SignatureStatus; provider: string; providerRef: string | null;
  signerName: string; signedAt: string | null;
};
export type DocumentRow = {
  id: string; docType: DocType; docNumber: string; docDate: string; status: DocStatus;
  salesOrderId: string; soNumber: string; poNumber: string; clientId: string; clientName: string;
  siteId: string; siteName: string; quantity: number | null; unit: string | null;
  files: DocFileRow[]; signature: SignatureRow | null;
};
export type DocFilter = {
  salesOrderId?: string; docType?: DocType; status?: DocStatus; q?: string; page?: number; pageSize?: number;
};

export type BastDetail = DocumentRow & {
  bastDate: string; receiverName: string | null; recipientAddress: string | null;
  amountShipped: number; amountReceived: number | null; amountLoss: number | null;
  shipmentId: string | null; driverName: string | null; plateNumber: string | null;
};

export type IssueDocInput = { salesOrderId: string };
export type SignBastInput = { bastId: string };
export type RegisterFileInput = {
  documentId: string; fileUrl: string; fileName: string; mimeType?: string | null; fileSizeBytes?: number | null;
};
export type FileUrl = { url: string; fileName: string; mimeType: string | null };
