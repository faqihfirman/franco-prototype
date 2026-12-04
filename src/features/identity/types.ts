export type RoleCode = "CLIENT" | "FOREMAN" | "MANAGEMENT" | "TRANSPORTER" | "DRIVER";

export type SessionUser = {
  userId: string;
  name: string;
  username: string;
  role: RoleCode;
  clientId: string | null;
  siteId: string | null;
  transporterId: string | null;
  /** Hanya untuk DRIVER (dari driver.user_id). */
  driverId: string | null;
};

export type LoginInput = { username: string; password: string };

export type AuditInput = {
  entityType: "PO" | "SO" | "LO" | "SPP" | "DO" | "BAST" | "SHIPMENT" | "SIGNATURE" | "OCR" | "INVOICE";
  entityId: string;
  fromStatus: string | null;
  toStatus: string;
  actorId: string;
  note?: string | null;
};

export type AuditRow = {
  id: string;
  entityType: string;
  entityId: string;
  fromStatus: string | null;
  toStatus: string;
  actorName: string;
  note: string | null;
  createdAt: string;
};

/** Halaman awal per peran setelah login. */
export const HOME_BY_ROLE: Record<RoleCode, string> = {
  CLIENT: "/beranda",
  FOREMAN: "/beranda",
  MANAGEMENT: "/beranda",
  TRANSPORTER: "/beranda",
  DRIVER: "/pengiriman",
};
