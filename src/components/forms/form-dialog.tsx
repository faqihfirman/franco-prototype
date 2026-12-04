"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { FieldInputs, type Field } from "@/components/forms/form-fields";
import type { ActionResult } from "@/app/_fe/result";

export type { Field };

type Props = {
  title: string;
  trigger?: ReactNode;
  triggerVariant?: "default" | "outline" | "ghost" | "secondary";
  triggerSize?: "default" | "sm";
  fields: Field[];
  initial?: Record<string, string>;
  submitLabel?: string;
  action: (values: Record<string, string>) => Promise<ActionResult>;
  /** Mode terkendali: dialog dibuka dari luar, tanpa tombol pemicu. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** Dialog form generik. Nilai dikirim sebagai string, server action yang mengubah tipe. */
export function FormDialog({ title, trigger, triggerVariant = "default", triggerSize = "default", fields, initial = {}, submitLabel = "Simpan", action, open: openProp, onOpenChange }: Props) {
  const router = useRouter();
  const [inner, setInner] = useState(false);
  const open = openProp ?? inner;
  const setOpen = (o: boolean) => { setInner(o); onOpenChange?.(o); };
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const set = (k: string, v: string) => setValues((s) => ({ ...s, [k]: v }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await action(values);
      if (r.ok) {
        setOpen(false);
        setValues(initial);
        router.refresh();
      } else setError(r.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setValues(initial); setError(null); } }}>
      {trigger ? <DialogTrigger render={<Button type="button" variant={triggerVariant} size={triggerSize} />}>{trigger}</DialogTrigger> : null}
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-h2">{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <FieldInputs fields={fields} values={values} onChange={set} />
          {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <DialogClose render={<Button type="button" variant="outline" />}>Batal</DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
