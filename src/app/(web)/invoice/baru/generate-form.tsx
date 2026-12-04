"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FieldInputs, type Field } from "@/components/forms/form-fields";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { BillableRow, GenerateInvoiceInput } from "@/features/billing/types";
import { formatLiter, formatRupiah } from "@/lib/format";
import { generateInvoiceAction, previewInvoiceAction } from "../actions";

type Opt = { id: string; name: string };

export function GenerateForm({ clients, transporters }: { clients: Opt[]; transporters: Opt[] }) {
  const router = useRouter();
  const [v, setV] = useState<Record<string, string>>({ type: "CLIENT", periodStart: "", periodEnd: "" });
  const [preview, setPreview] = useState<{ items: BillableRow[]; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const party: Field = v.type === "CLIENT"
    ? { name: "clientId", label: "Client", type: "select", required: true, options: clients.map((c) => ({ value: c.id, label: c.name })) }
    : { name: "transporterId", label: "Transportir", type: "select", required: true, options: transporters.map((c) => ({ value: c.id, label: c.name })) };
  const fields: Field[] = [
    { name: "type", label: "Tipe invoice", type: "select", required: true, options: [{ value: "CLIENT", label: "Client (harga jual)" }, { value: "TRANSPORTER", label: "Transportir (tarif OAT)" }] },
    party,
    { name: "periodStart", label: "Dari tanggal", type: "date", required: true },
    { name: "periodEnd", label: "Sampai tanggal", type: "date", required: true },
  ];
  const input = (): GenerateInvoiceInput => ({
    type: v.type as "CLIENT" | "TRANSPORTER", clientId: v.type === "CLIENT" ? v.clientId : undefined, transporterId: v.type === "TRANSPORTER" ? v.transporterId : undefined,
    periodStart: v.periodStart, periodEnd: v.periodEnd,
  });
  const missing = () => fields.find((f) => f.required && !v[f.name]);

  function check() {
    setError(null); setPreview(null);
    const m = missing();
    if (m) return setError(`${m.label} wajib diisi.`);
    start(async () => {
      const r = await previewInvoiceAction(input());
      if (!r.ok) return setError(r.error.message);
      setPreview(r.data);
    });
  }
  function create() {
    setError(null);
    start(async () => {
      const r = await generateInvoiceAction(input());
      if (!r.ok) return setError(r.error);
      router.push(r.message ? `/invoice/${r.message}` : "/invoice");
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="gap-6 p-4 sm:p-6">
        <FieldInputs fields={fields} values={v} onChange={(k, val) => { setPreview(null); setV((s) => (k === "type" ? { ...s, type: val, clientId: "", transporterId: "" } : { ...s, [k]: val })); }} />
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Link href="/invoice" className={buttonVariants({ variant: "outline" })}>Batal</Link>
          <Button type="button" variant="secondary" disabled={pending} onClick={check}>{pending && !preview ? <Loader2 aria-hidden className="animate-spin" /> : null}Periksa SO</Button>
        </div>
      </Card>
      {preview ? (
        <Card>
          <CardHeader><CardTitle className="text-h2">{preview.items.length} SO akan ditagih</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            <ul className="divide-y text-sm">
              {preview.items.map((r) => (
                <li key={r.salesOrderId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>{r.description}</span>
                  <span className="tabular-nums text-muted-foreground">{formatLiter(r.quantity)} x {formatRupiah(r.unitPrice)} = <b className="text-foreground">{formatRupiah(r.amount)}</b></span>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t pt-3"><span className="text-sm">Total</span><span className="text-stat tabular-nums">{formatRupiah(preview.total)}</span></div>
            <Button type="button" disabled={pending} onClick={create} className="self-end">{pending ? <Loader2 aria-hidden className="animate-spin" /> : null}Buat invoice draf</Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
