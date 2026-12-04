export type OcrStatus = "PENDING" | "PROCESSING" | "SUCCESS" | "FAILED" | "REVIEWED";

export type OcrExtracted = {
  docNumber?: string; receiverName?: string; amountReceived?: number; date?: string; [k: string]: unknown;
};
export type OcrResultRow = {
  id: string; documentFileId: string; documentId: string; docNumber: string; fileName: string;
  fileUrl: string; status: OcrStatus; attemptCount: number; lastError: string | null;
  confidence: number | null; extractedData: OcrExtracted | null; rawText: string | null;
  reviewedByName: string | null; reviewedAt: string | null; processedAt: string | null;
};
export type OcrFilter = { status?: OcrStatus; page?: number; pageSize?: number };
export type OverrideOcrInput = { fileId: string; extractedData: OcrExtracted };
export type UploadBastFileInput = {
  bastId: string; fileUrl: string; fileName: string; mimeType?: string | null; fileSizeBytes?: number | null;
};
