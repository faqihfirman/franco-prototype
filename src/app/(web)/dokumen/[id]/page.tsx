import Link from "next/link";
import { FileText, Printer } from "lucide-react";
import { requireSession } from "@/app/_fe/session";
import { ErrorState } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { StatusBadge } from "@/components/ds/status-badge";
import { ActionButton } from "@/components/forms/action-button";
import { BastPhotoUpload } from "@/components/forms/bast-photo-upload";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getBast, getDocument } from "@/features/documents";
import type { BastDetail } from "@/features/documents/types";
import { formatDateLong, formatLiter } from "@/lib/format";
import { signBastAction } from "../actions";

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><p className="text-label text-muted-foreground">{label}</p><div className="text-sm">{children}</div></div>
);

export default async function DokumenDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession("CLIENT", "FOREMAN", "MANAGEMENT", "TRANSPORTER");
  const { id } = await params;
  const res = await getDocument(id);
  if (!res.ok) return <ErrorState message={res.error.message} />;
  const d = res.data;
  const bast = d.docType === "BAST" ? await getBast(id) : null;
  const b: BastDetail | null = bast && bast.ok ? bast.data : null;
  const canSign = s.role === "CLIENT" && b && b.status === "ISSUED" && b.signature?.status !== "SIGNED";
  return (
    <>
      <PageHeader
        title={d.docNumber} subtitle={`${d.docType}, ${formatDateLong(d.docDate)}`}
        actions={
          <>
            <Link href={`/dokumen/${d.id}/cetak`} className={buttonVariants({ variant: "outline" })}><Printer aria-hidden />Cetak</Link>
            {canSign ? <ActionButton action={signBastAction} args={[d.id]} confirm={{ title: "Tanda tangan BAST", description: "Dengan menandatangani, stok site asal berkurang sebesar jumlah yang dikirim dan SO selesai. Tidak dapat dibatalkan.", confirmLabel: "Tanda tangan" }}>Tanda tangan</ActionButton> : null}
          </>
        }
      />
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Status"><StatusBadge domain="doc" value={d.status} /></Field>
          <Field label="SO">{d.soNumber}</Field>
          <Field label="PO">{d.poNumber}</Field>
          <Field label="Client">{d.clientName}</Field>
          <Field label="Site asal">{d.siteName}</Field>
          <Field label="Jumlah">{d.quantity == null ? "-" : formatLiter(d.quantity)}</Field>
          {b ? <Field label="Diterima">{b.amountReceived == null ? "Belum diisi" : formatLiter(b.amountReceived)}</Field> : null}
          {b ? <Field label="Susut">{b.amountLoss == null ? "-" : formatLiter(b.amountLoss)}</Field> : null}
          {b ? <Field label="Penerima">{b.receiverName ?? "-"}</Field> : null}
          {b ? <Field label="Driver dan kendaraan">{b.driverName ?? "-"}{b.plateNumber ? `, ${b.plateNumber}` : ""}</Field> : null}
          {b ? <Field label="Alamat tujuan"><span>{b.recipientAddress ?? "-"}</span></Field> : null}
        </CardContent>
      </Card>
      {d.docType === "BAST" ? (
        <Card>
          <CardHeader><CardTitle className="text-h2">Tanda tangan</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Status"><StatusBadge domain="signature" value={d.signature?.status ?? "PENDING"} /></Field>
            <Field label="Penyedia">{d.signature?.provider ?? "-"}</Field>
            <Field label="Referensi">{d.signature?.providerRef ?? "-"}</Field>
            <Field label="Waktu">{d.signature?.signedAt ? formatDateLong(d.signature.signedAt) : "-"}</Field>
          </CardContent>
        </Card>
      ) : null}
      <Card>
        <CardHeader><CardTitle className="text-h2">Berkas</CardTitle></CardHeader>
        <CardContent>
          {d.docType === "BAST" && s.role === "FOREMAN" && d.status === "ISSUED" ? <div className="mb-3"><BastPhotoUpload bastId={d.id} label="Unggah ulang foto BAST" size="default" /></div> : null}
          {d.files.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada berkas.</p> : (
            <ul className="divide-y">
              {d.files.map((f) => (
                <li key={f.id} className="flex items-center gap-3 py-2 text-sm">
                  <FileText aria-hidden className="size-4 text-muted-foreground" />
                  <Link href={f.fileUrl} className="font-medium underline-offset-4 hover:underline">{f.fileName}</Link>
                  <span className="text-caption">{f.source === "SYSTEM_GENERATED" ? "Dibuat sistem" : f.source === "DRIVER_UPLOAD" ? "Unggahan driver" : "Unggahan Foreman"}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
