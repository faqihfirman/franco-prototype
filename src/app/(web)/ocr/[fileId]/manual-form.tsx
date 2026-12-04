"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FieldInputs, type Field } from "@/components/forms/form-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { overrideOcrAction } from "../actions";

const FIELDS: Field[] = [
  { name: "docNumber", label: "Nomor dokumen" },
  { name: "receiverName", label: "Nama penerima" },
  { name: "amountReceived", label: "Jumlah diterima (L)", type: "number" },
  { name: "date", label: "Tanggal", type: "date" },
];

/** Input manual Foreman: menggantikan hasil OCR dan menandai REVIEWED. */
export function ManualForm({ fileId, initial }: { fileId: string; initial: Record<string, string> }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const r = await overrideOcrAction(fileId, values);
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      setMsg({ ok: true, text: "Tersimpan." }); router.refresh();
    });
  }
  return (
    <form onSubmit={submit}>
      <Card>
        <CardHeader><CardTitle className="text-h2">Input manual</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4">
          <FieldInputs fields={FIELDS} values={values} onChange={(k, v) => setValues((s) => ({ ...s, [k]: v }))} />
          {msg ? <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-sm text-success" : "text-sm text-danger"}>{msg.text}</p> : null}
          <Button type="submit" disabled={pending} className="self-end">{pending ? <Loader2 aria-hidden className="animate-spin" /> : null}Simpan hasil</Button>
        </CardContent>
      </Card>
    </form>
  );
}
