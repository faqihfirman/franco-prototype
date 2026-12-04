"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { OatPriceRow } from "@/features/master-data/types";
import type { PoDetail } from "@/features/ordering/types";
import { formatLiter, formatRupiah } from "@/lib/format";
import { splitAction } from "../../actions";

/** Tarif OAT yang berlaku pada tanggal PO. Bila ada beberapa periode, ambil yang mulai paling akhir. */
function oatOn(oat: OatPriceRow[], k: { transporterId?: string; skuId: string; siteId: string }, date: string) {
  return oat
    .filter((x) => x.transporterId === k.transporterId && x.skuId === k.skuId && x.siteId === k.siteId
      && x.validFrom.slice(0, 10) <= date && (!x.validUntil || x.validUntil.slice(0, 10) >= date))
    .sort((a, b) => b.validFrom.localeCompare(a.validFrom))[0];
}

export function ProsesForm({ po, transporters, oat }: { po: PoDetail; transporters: { id: string; name: string }[]; oat: OatPriceRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const items = po.items.filter((i) => !i.salesOrderId);
  const [pick, setPick] = useState<Record<string, string>>({});
  const items2 = transporters.map((t) => ({ value: t.id, label: t.name }));

  function submit() {
    setError(null);
    // Satu SO hanya berisi satu SKU dan satu transportir: kelompokkan per pasangan keduanya.
    const by = new Map<string, { transporterId: string; poItemIds: string[] }>();
    for (const i of items) {
      const t = pick[i.id];
      if (!t) continue;
      const key = `${t}|${i.skuId}`;
      const g = by.get(key) ?? { transporterId: t, poItemIds: [] };
      g.poItemIds.push(i.id);
      by.set(key, g);
    }
    if (by.size === 0) return setError("Pilih transportir untuk minimal satu item.");
    start(async () => {
      const r = await splitAction(po.id, [...by.values()]);
      if (r.ok) router.push(`/pesanan/${po.id}`);
      else setError(r.error);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {items.length === 0 ? <p className="text-sm text-muted-foreground">Semua item sudah dipecah menjadi SO.</p> : null}
      {items.map((i) => {
        const t = pick[i.id];
        const o = oatOn(oat, { transporterId: t, skuId: i.skuId, siteId: po.siteId }, po.poDate.slice(0, 10));
        return (
          <Card key={i.id}>
            <CardHeader><CardTitle className="text-h2">{i.skuCode} {i.skuName}</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3 sm:items-end">
              <div className="text-sm"><p className="text-label text-muted-foreground">Jumlah</p>{formatLiter(i.quantity)}</div>
              <div className="text-sm"><p className="text-label text-muted-foreground">Harga jual</p>{i.unitPrice == null ? "Belum ada" : formatRupiah(i.unitPrice)}</div>
              <div className="text-sm"><p className="text-label text-muted-foreground">Harga OAT</p>{t ? (o ? formatRupiah(o.price) : "Belum ada harga OAT") : "Pilih transportir"}</div>
              <div className="sm:col-span-3">
                <Select value={pick[i.id] ?? ""} onValueChange={(v) => setPick((p) => ({ ...p, [i.id]: v ?? "" }))} items={items2}>
                  <SelectTrigger aria-label={`Transportir untuk ${i.skuName}`} className="w-full"><SelectValue placeholder="Pilih transportir" /></SelectTrigger>
                  <SelectContent>{items2.map((o2) => <SelectItem key={o2.value} value={o2.value}>{o2.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        );
      })}
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      {items.length ? (
        <Button size="lg" disabled={pending} onClick={submit} className="w-full sm:w-auto sm:self-end">
          {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}Buat SO
        </Button>
      ) : null}
    </div>
  );
}
