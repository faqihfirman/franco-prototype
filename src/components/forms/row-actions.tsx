"use client";

import { Menu } from "@base-ui/react/menu";
import { Eye, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DeleteDialog, type RowDelete } from "@/components/forms/delete-dialog";
import { ViewDialog, type ViewDialogData } from "@/components/forms/view-dialog";
import { Button } from "@/components/ui/button";

export type { RowDelete };

const itemCls =
  "flex min-h-9 cursor-default items-center gap-2 rounded-md px-2 text-sm outline-none select-none data-[highlighted]:bg-muted";

/** Menu titik tiga per baris: Lihat (modal), Ubah (halaman), Hapus (konfirmasi). */
export function RowActions({ basePath, id, remove, view }: { basePath: string; id: string; remove?: RowDelete; view: ViewDialogData }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [viewing, setViewing] = useState(false);
  return (
    <>
      <Menu.Root>
        <Menu.Trigger render={<Button type="button" variant="ghost" size="icon" aria-label="Aksi baris" />}>
          <MoreHorizontal aria-hidden />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner align="end" sideOffset={4} className="z-50">
            <Menu.Popup className="min-w-36 rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none">
              <Menu.Item className={itemCls} onClick={() => setViewing(true)}>
                <Eye aria-hidden className="size-4" />Lihat
              </Menu.Item>
              <Menu.Item className={itemCls} onClick={() => router.push(`${basePath}/${id}/ubah`)}>
                <Pencil aria-hidden className="size-4" />Ubah
              </Menu.Item>
              {remove ? (
                <Menu.Item className={`${itemCls} text-danger`} onClick={() => setDeleting(true)}>
                  <Trash2 aria-hidden className="size-4" />Hapus
                </Menu.Item>
              ) : null}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <ViewDialog open={viewing} onOpenChange={setViewing} data={view} editHref={`${basePath}/${id}/ubah`} onDelete={remove ? () => setDeleting(true) : undefined} />
      {remove ? <DeleteDialog remove={remove} open={deleting} onOpenChange={setDeleting} /> : null}
    </>
  );
}
