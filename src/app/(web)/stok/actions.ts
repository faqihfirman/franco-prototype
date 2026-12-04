"use server";
import { revalidatePath } from "next/cache";
import { toAction, type ActionResult } from "@/app/_fe/result";
import * as inv from "@/features/inventory";

export async function issueLoAction(salesOrderId: string): Promise<ActionResult> {
  const r = await inv.issueLo({ salesOrderId });
  revalidatePath("/lo"); revalidatePath("/stok"); revalidatePath("/dokumen");
  return toAction(r, "LO terbit");
}
export async function cancelLoAction(documentId: string, note: string): Promise<ActionResult> {
  const r = await inv.cancelLo({ documentId, note });
  revalidatePath("/lo"); revalidatePath("/stok"); revalidatePath("/dokumen");
  return toAction(r, "LO dibatalkan");
}
