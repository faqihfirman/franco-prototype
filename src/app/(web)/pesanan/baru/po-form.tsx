"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { PoFormData } from "@/features/ordering/types";
import { formatRupiah } from "@/lib/format";
import { createPoAction, updatePoAction } from "../actions";

type Line = { skuId: string; quantity: string };
export type PoFormInitial = {
  id: string; branchId: string; siteId: string; poDate: string; recipientName: string; recipientPhone: string;
  recipientAddress: string; notes: string; lines: Line[];
};

function Pick({ id, value, onChange, items }: { id?: string; value: string; onChange: (v: string) => void; items: { value: string; label: string }[] }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v ?? "")} items={items}>
      <SelectTrigger id={id} className="w-full"><SelectValue placeholder="Pilih" /></SelectTrigger>
      <SelectContent>{items.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
    </Select>
  );
}

/** Form PO untuk buat (tanpa `initial`) dan ubah (dengan `initial`, hanya saat status Diajukan). */
export function PoForm({ data, initial }: { data: PoFormData; initial?: PoFormInitial }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [clientId, setClientId] = useState(data.clients.length === 1 ? data.clients[0].id : "");
  const [branchId, setBranchId] = useState(initial?.branchId ?? "");
  const [siteId, setSiteId] = useState(initial?.siteId ?? (data.sites.length === 1 ? data.sites[0].id : ""));
  const [f, setF] = useState({
    poDate: initial?.poDate ?? "", recipientName: initial?.recipientName ?? "", recipientPhone: initial?.recipientPhone ?? "",
    recipientAddress: initial?.recipientAddress ?? "", notes: initial?.notes ?? "",
  });
  const [lines, setLines] = useState<Line[]>(initial?.lines ?? [{ skuId: "", quantity: "" }]);

  const branches = useMemo(() => data.branches.filter((b) => !clientId || b.clientId === clientId), [data.branches, clientId]);
  const skuMap = useMemo(() => new Map(data.skus.map((s) => [s.id, s])), [data.skus]);
  const setLine = (i: number, p: Partial<Line>) => setLines((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const total = lines.reduce((a, l) => a + (skuMap.get(l.skuId)?.currentPrice ?? 0) * (Number(l.quantity) || 0), 0);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const items = lines.filter((l) => l.skuId && Number(l.quantity) > 0).map((l) => ({ skuId: l.skuId, quantity: Number(l.quantity) }));
    if (!branchId || !siteId) return setError("Pilih cabang dan site tujuan.");
    if (items.length === 0) return setError("Tambahkan minimal satu item dengan jumlah lebih dari 0.");
    start(async () => {
      const r = initial
        ? await updatePoAction(initial.id, { clientBranchId: branchId, siteId, ...f, items })
        : await createPoAction({ clientId: clientId || undefined, clientBranchId: branchId, siteId, ...f, items });
      if (r.ok) router.push(r.message ? `/pesanan/${r.message}` : "/pesanan");
      else setError(r.error);
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader><CardTitle className="text-h2">Item pesanan</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4">
          {lines.map((l, i) => {
            const sku = skuMap.get(l.skuId);
            return (
              <div key={i} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_9rem_auto] sm:items-end">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`sku-${i}`}>Produk</Label>
                  <Pick id={`sku-${i}`} value={l.skuId} onChange={(v) => setLine(i, { skuId: v })} items={data.skus.map((s) => ({ value: s.id, label: `${s.code} ${s.name}` }))} />
                  {sku?.currentPrice != null ? <p className="text-caption">Harga {formatRupiah(sku.currentPrice)} per {sku.unit}</p> : null}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`qty-${i}`}>Jumlah{sku ? ` (${sku.unit})` : ""}</Label>
                  <Input id={`qty-${i}`} type="number" inputMode="decimal" min="0" value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} />
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label="Hapus item" disabled={lines.length === 1} onClick={() => setLines((x) => x.filter((_, j) => j !== i))}><Trash2 aria-hidden /></Button>
              </div>
            );
          })}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="outline" onClick={() => setLines((l) => [...l, { skuId: "", quantity: "" }])}><Plus aria-hidden />Tambah item</Button>
            <p className="text-sm">Perkiraan nilai <b className="tabular-nums">{formatRupiah(total)}</b></p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-h2">Tujuan</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4">
          {data.clients.length > 1 ? (
            <div className="flex flex-col gap-1.5"><Label>Client</Label>
              <Pick value={clientId} onChange={(v) => { setClientId(v); setBranchId(""); }} items={data.clients.map((c) => ({ value: c.id, label: c.name }))} />
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5"><Label>Cabang client</Label>
            <Pick value={branchId} onChange={setBranchId} items={branches.map((b) => ({ value: b.id, label: b.name }))} />
          </div>
          <div className="flex flex-col gap-1.5"><Label>Site asal</Label>
            <Pick value={siteId} onChange={setSiteId} items={data.sites.map((s) => ({ value: s.id, label: s.name }))} />
          </div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="date">Tanggal PO</Label>
            <Input id="date" type="date" value={f.poDate} onChange={(e) => setF({ ...f, poDate: e.target.value })} /></div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="rn">Nama penerima</Label>
            <Input id="rn" value={f.recipientName} onChange={(e) => setF({ ...f, recipientName: e.target.value })} /></div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="rp">Telepon penerima</Label>
            <Input id="rp" type="tel" value={f.recipientPhone} onChange={(e) => setF({ ...f, recipientPhone: e.target.value })} /></div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="ra">Alamat penerima</Label>
            <Textarea id="ra" value={f.recipientAddress} onChange={(e) => setF({ ...f, recipientAddress: e.target.value })} /></div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="nt">Catatan</Label>
            <Textarea id="nt" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2 lg:col-span-3">
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto sm:self-end">
          {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}{initial ? "Simpan perubahan" : "Kirim PO"}
        </Button>
      </div>
    </form>
  );
}
