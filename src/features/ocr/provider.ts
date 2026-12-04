/**
 * Penyedia OCR. DITAHAN: pemanggilan Gemini belum dipasang sehingga `ocrEnabled()` selalu false.
 * Untuk mengaktifkan nanti: isi `GEMINI_API_KEY`, `OCR_PROVIDER=gemini`, lalu implementasikan `extract`
 * (kirim gambar dan minta JSON docNumber, receiverName, amountReceived, date). Alur percobaan ulang,
 * status FAILED, dan input manual di service.ts sudah siap dan tidak perlu diubah.
 */
export type OcrExtraction = {
  rawText: string;
  confidence: number;
  data: { docNumber?: string; receiverName?: string; amountReceived?: number; date?: string };
};

export const ocrEnabled = (): boolean => false;

export async function extract(input: { fileUrl: string; mimeType: string | null }): Promise<OcrExtraction> {
  void input;
  throw new Error("Penyedia OCR belum diaktifkan.");
}
