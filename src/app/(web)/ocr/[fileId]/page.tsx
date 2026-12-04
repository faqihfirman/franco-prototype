import { requireSession } from "@/app/_fe/session";
import { ErrorState } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { StatusBadge } from "@/components/ds/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getOcrResult } from "@/features/ocr";
import { formatDateLong } from "@/lib/format";
import { ManualForm } from "./manual-form";

export default async function OcrDetailPage({ params }: { params: Promise<{ fileId: string }> }) {
  const s = await requireSession("FOREMAN", "MANAGEMENT");
  const { fileId } = await params;
  const res = await getOcrResult(fileId);
  if (!res.ok) return <ErrorState message={res.error.message} />;
  const r = res.data;
  if (!r) return <ErrorState message="Hasil OCR tidak ditemukan." />;
  const d = r.extractedData ?? {};
  return (
    <>
      <PageHeader title={r.docNumber} subtitle={r.fileName} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-h2">Foto BAST</CardTitle></CardHeader>
          <CardContent>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={r.fileUrl} alt={`Foto ${r.docNumber}`} className="max-h-[32rem] w-full rounded-lg border object-contain" />
          </CardContent>
        </Card>
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader><CardTitle className="text-h2">Hasil pembacaan</CardTitle></CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
              <div><p className="text-label text-muted-foreground">Status</p><StatusBadge domain="ocr" value={r.status} /></div>
              <div><p className="text-label text-muted-foreground">Percobaan</p>{r.attemptCount} dari 3</div>
              <div><p className="text-label text-muted-foreground">Keyakinan</p>{r.confidence == null ? "-" : `${Math.round(r.confidence * 100)} persen`}</div>
              <div><p className="text-label text-muted-foreground">Ditinjau</p>{r.reviewedByName ? `${r.reviewedByName}, ${r.reviewedAt ? formatDateLong(r.reviewedAt) : ""}` : "-"}</div>
              {r.lastError ? <div className="sm:col-span-2"><p className="text-label text-muted-foreground">Keterangan</p><p className="text-warning">{r.lastError}</p></div> : null}
              <div><p className="text-label text-muted-foreground">Nomor dokumen</p>{String(d.docNumber ?? "-")}</div>
              <div><p className="text-label text-muted-foreground">Penerima</p>{String(d.receiverName ?? "-")}</div>
              <div><p className="text-label text-muted-foreground">Jumlah diterima</p>{d.amountReceived == null ? "-" : String(d.amountReceived)}</div>
            </CardContent>
          </Card>
          {s.role === "FOREMAN" ? <ManualForm fileId={r.documentFileId} initial={{ docNumber: String(d.docNumber ?? r.docNumber), receiverName: String(d.receiverName ?? ""), amountReceived: d.amountReceived == null ? "" : String(d.amountReceived), date: String(d.date ?? "") }} /> : null}
        </div>
      </div>
    </>
  );
}
