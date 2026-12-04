/**
 * Satu-satunya tempat pemetaan status ke tampilan lencana.
 * Nilai enum mengikuti `.agent/04-database.md` bagian 3. Bila enum di DDL
 * (`db/schema.sql`) berbeda, DDL menang dan berkas ini harus disesuaikan.
 *
 * Catatan keputusan: PROCESSING pada PO berwarna peringatan, sedangkan
 * PROCESSING pada OCR berwarna info, dan REVIEWED pada OCR berwarna peringatan.
 */

export type StatusTone = "neutral" | "info" | "warning" | "success" | "danger";

export type StatusMeta = { tone: StatusTone; label: string };

export const STATUS = {
  po: {
    SUBMITTED: { tone: "neutral", label: "Diajukan" },
    VERIFIED: { tone: "info", label: "Terverifikasi" },
    PROCESSING: { tone: "warning", label: "Diproses" },
    COMPLETED: { tone: "success", label: "Selesai" },
    CANCELLED: { tone: "danger", label: "Dibatalkan" },
  },
  so: {
    CREATED: { tone: "neutral", label: "Dibuat" },
    LOADED: { tone: "warning", label: "Dimuat" },
    COMPLETED: { tone: "success", label: "Selesai" },
    CANCELLED: { tone: "danger", label: "Dibatalkan" },
  },
  shipment: {
    ASSIGNED: { tone: "neutral", label: "Ditugaskan" },
    ACCEPTED: { tone: "info", label: "Diterima" },
    STARTED: { tone: "warning", label: "Dalam perjalanan" },
    COMPLETED: { tone: "success", label: "Selesai" },
  },
  doc: {
    DRAFT: { tone: "neutral", label: "Draf" },
    ISSUED: { tone: "info", label: "Terbit" },
    CANCELLED: { tone: "danger", label: "Dibatalkan" },
  },
  signature: {
    PENDING: { tone: "neutral", label: "Menunggu" },
    SIGNED: { tone: "success", label: "Ditandatangani" },
    FAILED: { tone: "danger", label: "Gagal" },
  },
  ocr: {
    PENDING: { tone: "neutral", label: "Menunggu" },
    PROCESSING: { tone: "info", label: "Diproses" },
    SUCCESS: { tone: "success", label: "Berhasil" },
    FAILED: { tone: "danger", label: "Gagal" },
    REVIEWED: { tone: "warning", label: "Ditinjau" },
  },
  movement: {
    IN: { tone: "neutral", label: "Masuk" },
    OUT: { tone: "info", label: "Keluar" },
  },
  invoice: {
    DRAFT: { tone: "neutral", label: "Draf" },
    ISSUED: { tone: "info", label: "Terbit" },
    PAID: { tone: "success", label: "Lunas" },
  },
  stock: {
    BELOW_MIN: { tone: "danger", label: "Di bawah minimum" },
  },
} as const satisfies Record<string, Record<string, StatusMeta>>;

export type StatusDomain = keyof typeof STATUS;
export type StatusValue<D extends StatusDomain> = keyof (typeof STATUS)[D] & string;

export const DOMAIN_LABEL: Record<StatusDomain, string> = {
  po: "Purchase order (PO)",
  so: "Sales order (SO)",
  shipment: "Pengiriman",
  doc: "Dokumen",
  signature: "Tanda tangan",
  ocr: "OCR",
  movement: "Mutasi stok",
  invoice: "Invoice",
  stock: "Stok",
};

export function getStatus<D extends StatusDomain>(
  domain: D,
  value: StatusValue<D>,
): StatusMeta {
  return (STATUS[domain] as Record<string, StatusMeta>)[value];
}

export const TONE_CLASS: Record<StatusTone, string> = {
  neutral: "bg-muted text-foreground border-border",
  info: "bg-info-bg text-info-fg border-info-border",
  warning: "bg-warning-bg text-warning-fg border-warning-border",
  success: "bg-success-bg text-success-fg border-success-border",
  danger: "bg-danger-bg text-danger-fg border-danger-border",
};
