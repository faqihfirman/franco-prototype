import { requireSession } from "@/app/_fe/session";
import { ErrorState } from "@/app/_fe/page-parts";
import { getInvoice } from "@/features/billing";
import { formatDateLong, formatDateShort, formatLiter, formatRupiah } from "@/lib/format";
import { PrintButton } from "@/app/(web)/dokumen/[id]/cetak/print-button";

export default async function InvoiceCetakPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession("CLIENT", "MANAGEMENT", "TRANSPORTER");
  const res = await getInvoice((await params).id);
  if (!res.ok) return <ErrorState message={res.error.message} />;
  const inv = res.data;
  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6 rounded-xl border bg-card p-8 print:max-w-none print:border-0 print:p-0">
      <header className="flex items-start justify-between gap-4 border-b pb-4">
        <div><p className="text-caption">PT Patra Logistik</p><h1 className="text-h1">Invoice</h1></div>
        <div className="text-right text-sm"><p className="font-semibold">{inv.invoiceNumber}</p><p>{inv.issuedAt ? formatDateLong(inv.issuedAt) : "Draf"}</p></div>
      </header>
      <dl className="grid grid-cols-[8rem_1fr] gap-y-1 text-sm">
        <dt className="text-muted-foreground">Kepada</dt><dd>{inv.partyName}</dd>
        <dt className="text-muted-foreground">Periode</dt><dd>{formatDateShort(inv.periodStart)} sampai {formatDateShort(inv.periodEnd)}</dd>
      </dl>
      <table className="w-full text-sm">
        <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 font-medium">SO</th><th className="font-medium">Jumlah</th><th className="font-medium">Harga</th><th className="text-right font-medium">Jumlah harga</th></tr></thead>
        <tbody>{inv.items.map((i) => <tr key={i.id} className="border-b"><td className="py-2">{i.description ?? i.soNumber}</td><td className="tabular-nums">{formatLiter(i.quantity)}</td><td className="tabular-nums">{formatRupiah(i.unitPrice)}</td><td className="text-right tabular-nums">{formatRupiah(i.amount)}</td></tr>)}</tbody>
        <tfoot><tr><td colSpan={3} className="pt-3 text-right font-medium">Total</td><td className="pt-3 text-right text-h2 tabular-nums">{formatRupiah(inv.totalAmount)}</td></tr></tfoot>
      </table>
      <PrintButton />
    </article>
  );
}
