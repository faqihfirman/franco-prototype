"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type ViewDialogData = {
  title: string;
  subtitle: string;
  badges?: { label: string; tone?: "default" | "secondary" | "destructive" | "outline" }[];
  highlight?: { label: string; value: string };
  details: [label: string, value: string][];
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: ViewDialogData;
  editHref: string;
  onDelete?: () => void;
};

/** Modal rincian satu data: judul, lencana, nilai utama, daftar rincian, dan aksi. */
export function ViewDialog({ open, onOpenChange, data, editHref, onDelete }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="gap-1 border-b bg-muted/40 p-5 pr-12">
          <p className="text-caption">{data.subtitle}</p>
          <DialogTitle className="text-h2">{data.title}</DialogTitle>
          <DialogDescription className="sr-only">Rincian {data.subtitle}</DialogDescription>
          {data.badges?.length ? (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {data.badges.map((b) => <Badge key={b.label} variant={b.tone ?? "secondary"}>{b.label}</Badge>)}
            </div>
          ) : null}
        </DialogHeader>

        <div className="flex flex-col gap-4 p-5">
          {data.highlight ? (
            <div className="rounded-lg border bg-card px-4 py-3">
              <p className="text-caption">{data.highlight.label}</p>
              <p className="text-h2 tabular-nums">{data.highlight.value}</p>
            </div>
          ) : null}
          <dl className="divide-y">
            {data.details.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5 first:pt-0 last:pb-0">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="text-sm font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <DialogFooter className="m-0 flex-col-reverse gap-2 border-t bg-muted/40 p-4 sm:flex-row sm:justify-between">
          {onDelete ? (
            <Button type="button" variant="ghost" className="text-destructive" onClick={() => { onOpenChange(false); onDelete(); }}>
              <Trash2 aria-hidden />Hapus
            </Button>
          ) : <span />}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <DialogClose render={<Button variant="outline" />}>Tutup</DialogClose>
            <Link href={editHref} className={buttonVariants()}><Pencil aria-hidden />Ubah</Link>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
