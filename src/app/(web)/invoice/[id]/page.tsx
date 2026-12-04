import Link from "next/link";
import { Printer } from "lucide-react";
import { requireSession } from "@/app/_fe/session";
import { ErrorState } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { StatusBadge } from "@/components/ds/status-badge";
import { ActionButton } from "@/components/forms/action-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getInvoice } from "@/features/billing";
import { formatDateLong, formatDateShort, formatLiter, formatRupiah } from "@/lib/format";
import { issueInvoiceAction, markPaidAction } from "../actions";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession("CLIENT", "MANAGEMENT", "TRANSPORTER");
  const res = await getInvoice((await params).id);
  if (!res.ok) return <ErrorState message={res.error.message} />;
  const inv = res.data;
  return (
    <>
      <PageHeader
        title={inv.invoiceNumber} subtitle={`${inv.invoiceType === "CLIENT" ? "Client" : "Transportir"}, ${inv.partyName}`}
        actions={
          <>
            <Link href={`/invoice/${inv.id}/cetak`} className={buttonVariants({ variant: "outline" })}><Printer aria-hidden />Cetak atau PDF</Link>
            {s.role === "MANAGEMENT" && inv.status === "DRAFT" ? <ActionButton action={issueInvoiceAction} args={[inv.id]} confirm={{ title: "Terbitkan invoice", description: "Invoice berstatus terbit dan tidak bisa diubah lagi.", confirmLabel: "Terbitkan" }}>Terbitkan</ActionButton> : null}
            {s.role === "MANAGEMENT" && inv.status === "ISSUED" ? <ActionButton action={markPaidAction} args={[inv.id]} confirm={{ title: "Tandai lunas", description: `Pembayaran ${formatRupiah(inv.totalAmount)} dicatat lunas.`, confirmLabel: "Tandai lunas" }}>Tandai lunas</ActionButton> : null}
          </>
        }
      />
      <Card><CardContent className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div><p className="text-label text-muted-foreground">Status</p><StatusBadge domain="invoice" value={inv.status} /></div>
        <div><p className="text-label text-muted-foreground">Periode</p>{formatDateShort(inv.periodStart)} sampai {formatDateShort(inv.periodEnd)}</div>
        <div><p className="text-label text-muted-foreground">Diterbitkan</p>{inv.issuedAt ? formatDateLong(inv.issuedAt) : "-"}</div>
        <div><p className="text-label text-muted-foreground">Total</p><span className="text-stat tabular-nums">{formatRupiah(inv.totalAmount)}</span></div>
      </CardContent></Card>
      <Card className="gap-0 px-0">
        <CardHeader className="pb-3"><CardTitle className="text-h2">Rincian</CardTitle></CardHeader>
        <ul className="divide-y border-t">
          {inv.items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-(--card-spacing) py-3 text-sm">
              <span><b className="font-medium">{i.soNumber}</b> <span className="text-muted-foreground">({i.poNumber})</span><br /><span className="text-caption">{i.description}</span></span>
              <span className="tabular-nums text-muted-foreground">{formatLiter(i.quantity)} x {formatRupiah(i.unitPrice)} = <b className="text-foreground">{formatRupiah(i.amount)}</b></span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
