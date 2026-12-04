"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import type { ActionResult } from "@/app/_fe/result";

type Props = {
  /** Server action langsung (bukan closure) bila dipakai dari komponen server, argumennya lewat `args`. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action: (...args: any[]) => Promise<ActionResult>;
  args?: unknown[];
  children: ReactNode;
  variant?: "default" | "outline" | "secondary" | "destructive" | "ghost";
  size?: "default" | "sm";
  className?: string;
  /** Bila ada, tombol membuka dialog konfirmasi dulu. */
  confirm?: { title: string; description: string; confirmLabel: string };
};

/** Tombol aksi: panggil server action, tampilkan error di bawah tombol, lalu segarkan halaman. */
export function ActionButton({ action, args, children, variant = "default", size = "default", className, confirm }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  function run() {
    setError(null);
    start(async () => {
      const r = await action(...(args ?? []));
      if (r.ok) {
        setOpen(false);
        router.refresh();
      } else setError(r.error);
    });
  }

  const label = (
    <>
      {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}
      {children}
    </>
  );
  const err = error ? (
    <p role="alert" className="text-caption text-danger">{error}</p>
  ) : null;

  if (!confirm) {
    return (
      <div className="flex flex-col gap-1">
        <Button type="button" variant={variant} size={size} className={className} disabled={pending} onClick={run}>{label}</Button>
        {err}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button type="button" variant={variant} size={size} className={className} />}>{children}</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-h2">{confirm.title}</DialogTitle>
            <DialogDescription>{confirm.description}</DialogDescription>
          </DialogHeader>
          {err}
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <DialogClose render={<Button variant="outline" />}>Kembali</DialogClose>
            <Button type="button" variant={variant === "destructive" ? "destructive" : "default"} disabled={pending} onClick={run}>
              {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}
              {confirm.confirmLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
