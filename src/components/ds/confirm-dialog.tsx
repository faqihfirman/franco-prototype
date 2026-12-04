"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type ConfirmDialogProps = {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
};

/** Konfirmasi untuk aksi yang tidak dapat dibatalkan (batalkan PO atau LO, tanda tangan BAST). */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel = "Kembali",
  destructive = false,
}: ConfirmDialogProps) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant={destructive ? "destructive" : "default"} />}>
        {trigger}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-h2">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <DialogClose render={<Button variant="outline" />}>{cancelLabel}</DialogClose>
          <DialogClose render={<Button variant={destructive ? "destructive" : "default"} />}>
            {confirmLabel}
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
