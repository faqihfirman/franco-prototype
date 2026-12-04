import Link from "next/link";
import { requireSession } from "@/app/_fe/session";
import { ErrorState } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { ResponsiveTable, type Column } from "@/components/ds/responsive-table";
import { StatusBadge } from "@/components/ds/status-badge";
import { ActionButton } from "@/components/forms/action-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPo } from "@/features/ordering";
import type { PoItemRow, SoSummary } from "@/features/ordering/types";
import { formatDateLong, formatLiter, formatRupiah } from "@/lib/format";
import { cancelPoAction, verifyPoAction } from "../actions";

const itemCols: Column<PoItemRow>[] = [
  { key: "sku", header: "Produk", role: "title", cell: (r) => `${r.skuCode} ${r.skuName}` },
  { key: "qty", header: "Jumlah", role: "field", cell: (r) => formatLiter(r.quantity) },
  { key: "price", header: "Harga", role: "field", cell: (r) => (r.unitPrice == null ? "-" : formatRupiah(r.unitPrice)) },
  { key: "so", header: "SO", role: "field", cell: (r) => (r.salesOrderId ? "Sudah dipecah" : "Belum dipecah") },
];

export default async function PoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession("CLIENT", "FOREMAN", "MANAGEMENT");
  const { id } = await params;
  const res = await getPo(id);
  if (!res.ok) return <ErrorState message={res.error.message} />;
  const po = res.data;
  // Ubah dan batal hanya sebelum verifikasi, oleh Client atau Foreman (sesuai service).
  const editable = po.status === "SUBMITTED" && (s.role === "CLIENT" || s.role === "FOREMAN");
  const soCols: Column<SoSummary>[] = [
    { key: "so", header: "No. SO", role: "title", cell: (r) => r.soNumber },
    { key: "st", header: "Status", role: "status", cell: (r) => <StatusBadge domain="so" value={r.status} /> },
    { key: "tr", header: "Transportir", role: "field", cell: (r) => r.transporterName },
    { key: "qty", header: "Jumlah", role: "field", cell: (r) => `${r.skuName}, ${formatLiter(r.quantity)}` },
    { key: "sh", header: "Pengiriman", role: "field", cell: (r) => r.shipmentStatus ?? "-" },
  ];
  return (
    <>
      <PageHeader
        title={po.poNumber}
        subtitle={`${formatDateLong(po.poDate)}, ${po.clientName}`}
        actions={
          <div className="flex flex-col gap-2 sm:flex-row">
            {s.role === "MANAGEMENT" && po.status === "SUBMITTED" ? <ActionButton action={verifyPoAction} args={[po.id]} confirm={{ title: "Verifikasi PO", description: "PO akan ditandai terverifikasi dan siap dipecah menjadi SO.", confirmLabel: "Verifikasi" }}>Verifikasi PO</ActionButton> : null}
            {s.role === "MANAGEMENT" && (po.status === "VERIFIED" || po.status === "PROCESSING") ? <Link href={`/pesanan/${po.id}/proses`} className={buttonVariants()}>Proses PO</Link> : null}
            {editable ? <Link href={`/pesanan/${po.id}/ubah`} className={buttonVariants({ variant: "outline" })}>Ubah PO</Link> : null}
            {editable ? <ActionButton variant="destructive" action={cancelPoAction} args={[po.id]} confirm={{ title: "Batalkan PO", description: "PO akan dibatalkan dan tidak dapat dikembalikan.", confirmLabel: "Batalkan PO" }}>Batalkan PO</ActionButton> : null}
          </div>
        }
      />
      <Card>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div><p className="text-label text-muted-foreground">Status</p><StatusBadge domain="po" value={po.status} /></div>
          <div><p className="text-label text-muted-foreground">Cabang</p>{po.branchName}</div>
          <div><p className="text-label text-muted-foreground">Site asal</p>{po.siteName}</div>
          <div><p className="text-label text-muted-foreground">Dibuat oleh</p>{po.createdByName}</div>
          <div><p className="text-label text-muted-foreground">Penerima</p>{po.recipientName ?? "-"} {po.recipientPhone ?? ""}</div>
          <div className="sm:col-span-2"><p className="text-label text-muted-foreground">Alamat</p>{po.recipientAddress ?? "-"}</div>
          {po.notes ? <div className="sm:col-span-4"><p className="text-label text-muted-foreground">Catatan</p>{po.notes}</div> : null}
        </CardContent>
      </Card>
      <Card className="gap-0 px-0">
        <CardHeader className="pb-3"><CardTitle className="text-h2">Item</CardTitle></CardHeader>
        <ResponsiveTable columns={itemCols} rows={po.items} rowKey={(r) => r.id} caption="Item PO" />
      </Card>
      <Card className="gap-0 px-0">
        <CardHeader className="pb-3"><CardTitle className="text-h2">Sales order terkait</CardTitle></CardHeader>
        {po.salesOrders.length ? <ResponsiveTable columns={soCols} rows={po.salesOrders} rowKey={(r) => r.id} caption="SO terkait" /> : <p className="px-4 pb-4 text-sm text-muted-foreground">Belum ada SO.</p>}
      </Card>
    </>
  );
}
