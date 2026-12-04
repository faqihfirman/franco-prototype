import { Search } from "lucide-react";
import { requireSession } from "@/app/_fe/session";
import { ErrorState } from "@/app/_fe/page-parts";
import { EmptyState } from "@/components/ds/empty-state";
import { PageHeader } from "@/components/ds/page-header";
import { StatusBadge } from "@/components/ds/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { traceShipment } from "@/features/reporting";
import type { TraceNode } from "@/features/reporting/types";
import { formatDateShort, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const KIND: Record<TraceNode["kind"], string> = {
  PO: "PO", SO: "Sales order", LO: "Loading order", SPP: "SPP", DO: "Delivery order", SHIPMENT: "Pengiriman",
  BAST: "BAST", SIGNATURE: "Tanda tangan", OCR: "OCR", STOCK: "Mutasi stok", INVOICE: "Invoice",
};
const ENTITY: Record<string, string> = { PO: "PO", SO: "SO", LO: "LO", SPP: "SPP", DO: "DO", BAST: "BAST", SHIPMENT: "Pengiriman", SIGNATURE: "Tanda tangan", OCR: "OCR", INVOICE: "Invoice" };

function badge(n: TraceNode) {
  if (!n.status) return null;
  if (n.kind === "SO") return <StatusBadge domain="so" value={n.status as "CREATED"} />;
  if (n.kind === "SHIPMENT") return <StatusBadge domain="shipment" value={n.status as "ASSIGNED"} />;
  if (n.kind === "SIGNATURE") return <StatusBadge domain="signature" value={n.status as "PENDING"} />;
  if (n.kind === "OCR") return <StatusBadge domain="ocr" value={n.status as "PENDING"} />;
  if (n.kind === "INVOICE") return <StatusBadge domain="invoice" value={n.status as "DRAFT"} />;
  if (n.kind === "STOCK") return <StatusBadge domain="movement" value={n.status as "OUT"} />;
  return <StatusBadge domain="doc" value={n.status as "ISSUED"} />;
}

export default async function KetelusuranPage({ searchParams }: { searchParams: Promise<{ po?: string }> }) {
  await requireSession("CLIENT", "MANAGEMENT");
  const po = (await searchParams).po?.trim();
  const res = po ? await traceShipment({ poNumber: po }) : null;
  return (
    <>
      <PageHeader title="Ketelusuran" subtitle="Rantai satu PO sampai invoice dalam satu halaman" />
      <form method="get" className="flex max-w-xl gap-2">
        <Input name="po" defaultValue={po} placeholder="Nomor PO, misalnya PO-2026-0015" aria-label="Nomor PO" />
        <Button type="submit"><Search aria-hidden />Telusuri</Button>
      </form>

      {!res ? <Card><EmptyState icon={Search} title="Masukkan nomor PO" description="Hasilnya menampilkan SO, LO, SPP, DO, pengiriman, BAST, stok, dan invoice." /></Card>
        : !res.ok ? <ErrorState message={res.error.message} /> : (
          <>
            <Card><CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <span className="text-h2">{res.data.po.poNumber}</span><StatusBadge domain="po" value={res.data.po.status as "SUBMITTED"} /><span className="text-muted-foreground">{res.data.po.clientName}</span>
            </CardContent></Card>
            {res.data.salesOrders.length === 0 ? <Card><EmptyState icon={Search} title="Belum ada SO" description="PO ini belum dipecah menjadi sales order." /></Card> : res.data.salesOrders.map((so) => (
              <Card key={so.id}>
                <CardHeader><CardTitle className="text-h2">{so.soNumber}</CardTitle></CardHeader>
                <CardContent>
                  <ol>
                    {so.nodes.map((n, i) => (
                      <li key={n.id} className="flex gap-3">
                        <div className="flex flex-col items-center"><span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" />{i < so.nodes.length - 1 ? <span aria-hidden className="w-px flex-1 bg-border" /> : null}</div>
                        <div className="flex flex-1 flex-wrap items-center justify-between gap-2 pb-4">
                          <div><p className="text-caption">{KIND[n.kind]}</p><p className="text-sm font-medium">{n.label}</p>{n.detail ? <p className="text-caption">{n.detail}</p> : null}</div>
                          <div className="flex items-center gap-3 text-caption">{n.at ? <span>{formatDateShort(n.at)}{n.at.includes("T") ? `, ${formatTime(n.at)}` : ""}</span> : null}{badge(n)}</div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </CardContent>
              </Card>
            ))}
            <Card className="gap-0 px-0">
              <CardHeader className="pb-3"><CardTitle className="text-h2">Riwayat perubahan status</CardTitle></CardHeader>
              <ul className={cn("divide-y border-t", res.data.audit.length === 0 && "hidden")}>
                {res.data.audit.map((a, i) => (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-(--card-spacing) py-2.5 text-sm">
                    <span><b className="font-medium">{ENTITY[a.entityType] ?? a.entityType}</b>: {a.fromStatus ? `${a.fromStatus} ke ` : ""}{a.toStatus}{a.note ? <span className="text-muted-foreground">, {a.note}</span> : null}</span>
                    <span className="text-caption">{a.actorName}, {formatDateShort(a.createdAt)} {formatTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
              {res.data.audit.length === 0 ? <p className="px-(--card-spacing) pb-4 text-sm text-muted-foreground">Belum ada riwayat.</p> : null}
            </Card>
          </>
        )}
    </>
  );
}
