"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FieldInputs, type Field } from "@/components/forms/form-fields";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { AssignOptions } from "@/features/delivery/types";
import { formatLiter } from "@/lib/format";
import { assignAction } from "../actions";

export function AssignForm({ salesOrderId, options, quantity }: { salesOrderId: string; options: AssignOptions; quantity: number }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fields: Field[] = [
    { name: "driverId", label: "Driver", type: "select", required: true, options: options.drivers.map((d) => ({ value: d.id, label: d.name })) },
    { name: "vehicleId", label: "Kendaraan", type: "select", required: true, options: options.vehicles.map((v) => ({ value: v.id, label: `${v.plateNumber}${v.capacityLiter ? `, ${formatLiter(v.capacityLiter)}` : ""}` })) },
  ];
  const cap = options.vehicles.find((v) => v.id === values.vehicleId)?.capacityLiter;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!values.driverId || !values.vehicleId) return setError("Pilih driver dan kendaraan.");
    start(async () => {
      const r = await assignAction(salesOrderId, values.driverId, values.vehicleId);
      if (!r.ok) return setError(r.error);
      router.push("/penugasan"); router.refresh();
    });
  }
  return (
    <form onSubmit={submit}>
      <Card className="gap-6 p-4 sm:p-6">
        <FieldInputs fields={fields} values={values} onChange={(k, v) => setValues((s) => ({ ...s, [k]: v }))} />
        {cap != null && cap < quantity ? <p className="text-sm text-warning">Kapasitas kendaraan ({formatLiter(cap)}) lebih kecil dari muatan ({formatLiter(quantity)}).</p> : null}
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Link href="/penugasan" className={buttonVariants({ variant: "outline" })}>Batal</Link>
          <Button type="submit" disabled={pending}>{pending ? <Loader2 aria-hidden className="animate-spin" /> : null}Tugaskan</Button>
        </div>
      </Card>
    </form>
  );
}
