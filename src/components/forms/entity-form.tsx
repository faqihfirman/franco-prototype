"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ActionResult } from "@/app/_fe/result";
import { FieldInputs, type Field } from "@/components/forms/form-fields";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Props = {
  fields: Field[];
  initial: Record<string, string>;
  action: (values: Record<string, string>) => Promise<ActionResult>;
  /** Tujuan setelah simpan dan tombol Batal. */
  backHref: string;
  submitLabel?: string;
};

/** Form satu halaman penuh (buat dan ubah). Menggantikan dialog modal. */
export function EntityForm({ fields, initial, action, backHref, submitLabel = "Simpan" }: Props) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const missing = fields.find((f) => f.required && !(values[f.name] ?? "").trim());
    if (missing) return setError(`${missing.label} wajib diisi.`);
    start(async () => {
      const r = await action(values);
      if (!r.ok) return setError(r.error);
      router.push(backHref);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit}>
      <Card className="gap-6 p-4 sm:p-6">
        <FieldInputs fields={fields} values={values} onChange={(k, v) => setValues((s) => ({ ...s, [k]: v }))} />
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
          <Link href={backHref} className={buttonVariants({ variant: "outline" })}>Batal</Link>
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}
            {submitLabel}
          </Button>
        </div>
      </Card>
    </form>
  );
}
