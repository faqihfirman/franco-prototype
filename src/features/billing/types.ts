export type InvoiceType = "CLIENT" | "TRANSPORTER";
export type InvoiceStatus = "DRAFT" | "ISSUED" | "PAID";

export type InvoiceRow = {
  id: string; invoiceNumber: string; invoiceType: InvoiceType; status: InvoiceStatus;
  partyId: string; partyName: string; periodStart: string; periodEnd: string;
  issuedAt: string | null; totalAmount: number; itemCount: number;
};
export type InvoiceItemRow = {
  id: string; salesOrderId: string; soNumber: string; poNumber: string; description: string | null;
  quantity: number; unitPrice: number; amount: number;
};
export type InvoiceDetail = InvoiceRow & { items: InvoiceItemRow[] };
export type InvoiceFilter = { status?: InvoiceStatus; invoiceType?: InvoiceType; page?: number; pageSize?: number };
export type GenerateInvoiceInput = {
  type: InvoiceType; clientId?: string; transporterId?: string; periodStart: string; periodEnd: string;
};

export type BillableRow = { salesOrderId: string; soNumber: string; poNumber: string; description: string; quantity: number; unitPrice: number; amount: number };
