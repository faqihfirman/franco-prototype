"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ActionResult } from "@/app/_fe/result";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** Batalkan LO dengan alasan wajib. Dipakai untuk LO macet (BAST belum ditandatangani). */
export function CancelLoButton({ docNumber, onCancel }: { docNumber: string; onCancel: (note: string) => Promise<ActionResult> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    setError(null);
    if (!note.trim()) return setError("Alasan pembatalan wajib diisi.");
    start(async () => {
      const r = await onCancel(note.trim());
      if (!r.ok) return setError(r.error);
      setOpen(false); setNote(""); router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setError(null); }}>
      <DialogTrigger render={<Button type="button" variant="ghost" className="text-destructive" />}>Batalkan</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-h2">Batalkan {docNumber}</DialogTitle>
          <DialogDescription>Alokasi stok dilepas dan SPP atau DO yang bergantung ikut dibatalkan. Tidak bisa dikembalikan.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="lo-note">Alasan</Label>
          <Textarea id="lo-note" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <DialogClose render={<Button variant="outline" />}>Kembali</DialogClose>
          <Button type="button" variant="destructive" disabled={pending} onClick={submit}>
            {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}Batalkan LO
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
