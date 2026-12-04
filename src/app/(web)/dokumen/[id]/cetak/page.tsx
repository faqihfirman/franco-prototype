import { requireSession } from "@/app/_fe/session";
import { ErrorState } from "@/app/_fe/page-parts";
import { getDocument } from "@/features/documents";
import { formatDateLong, formatLiter } from "@/lib/format";
import { PrintButton } from "./print-button";

const TITLE: Record<string, string> = {
  LO: "Loading Order", SPP: "Surat Perintah Pengiriman", DO: "Delivery Order", BAST: "Berita Acara Serah Terima",
};

export default async function CetakPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER");
  const res = await getDocument((await params).id);
  if (!res.ok) return <ErrorState message={res.error.message} />;
  const d = res.data;
  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-6 rounded-xl border bg-card p-8 print:max-w-none print:border-0 print:p-0">
      <header className="flex items-start justify-between gap-4 border-b pb-4">
        <div>
          <p className="text-caption">PT Patra Logistik</p>
          <h1 className="text-h1">{TITLE[d.docType] ?? d.docType}</h1>
        </div>
        <div className="text-right text-sm"><p className="font-semibold">{d.docNumber}</p><p>{formatDateLong(d.docDate)}</p></div>
      </header>
      <dl className="grid grid-cols-[10rem_1fr] gap-y-2 text-sm">
        <dt className="text-muted-foreground">Sales order</dt><dd>{d.soNumber}</dd>
        <dt className="text-muted-foreground">Purchase order</dt><dd>{d.poNumber}</dd>
        <dt className="text-muted-foreground">Client</dt><dd>{d.clientName}</dd>
        <dt className="text-muted-foreground">Site asal</dt><dd>{d.siteName}</dd>
        <dt className="text-muted-foreground">Jumlah</dt><dd>{d.quantity == null ? "-" : formatLiter(d.quantity)}</dd>
        <dt className="text-muted-foreground">Status</dt><dd>{d.status}</dd>
        {d.signature?.providerRef ? <><dt className="text-muted-foreground">Tanda tangan</dt><dd>{d.signature.signerName}, ref {d.signature.providerRef}</dd></> : null}
      </dl>
      <PrintButton />
    </article>
  );
}
