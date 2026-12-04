"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ActionResult } from "@/app/_fe/result";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

export type RowDelete = { title: string; description: string; confirmLabel: string; action: () => Promise<ActionResult> };

type Props = { remove: RowDelete; open: boolean; onOpenChange: (open: boolean) => void; redirectTo?: string };

/** Konfirmasi hapus. Setelah berhasil: pindah ke `redirectTo` bila ada, kalau tidak muat ulang halaman. */
export function DeleteDialog({ remove, open, onOpenChange, redirectTo }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function confirm() {
    setError(null);
    start(async () => {
      const r = await remove.action();
      if (!r.ok) return setError(r.error);
      onOpenChange(false);
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (o) setError(null); onOpenChange(o); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-h2">{remove.title}</DialogTitle>
          <DialogDescription>{remove.description}</DialogDescription>
        </DialogHeader>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <DialogClose render={<Button variant="outline" />}>Kembali</DialogClose>
          <Button type="button" variant="destructive" disabled={pending} onClick={confirm}>
            {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}
            {remove.confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Tombol Hapus untuk halaman detail. */
export function DeleteButton({ remove, redirectTo }: { remove: RowDelete; redirectTo: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="destructive" onClick={() => setOpen(true)}>Hapus</Button>
      <DeleteDialog remove={remove} open={open} onOpenChange={setOpen} redirectTo={redirectTo} />
    </>
  );
}
