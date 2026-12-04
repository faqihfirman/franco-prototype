"use server";
import { revalidatePath } from "next/cache";
import { toAction, type ActionResult } from "@/app/_fe/result";
import * as ocr from "@/features/ocr";

export async function overrideOcrAction(fileId: string, v: Record<string, string>): Promise<ActionResult> {
  const amount = v.amountReceived?.trim() ? Number(v.amountReceived) : undefined;
  const r = await ocr.overrideOcr({
    fileId, extractedData: {
      docNumber: v.docNumber?.trim() || undefined, receiverName: v.receiverName?.trim() || undefined,
      amountReceived: Number.isFinite(amount) ? amount : undefined, date: v.date?.trim() || undefined,
    },
  });
  revalidatePath("/ocr"); revalidatePath(`/ocr/${fileId}`); revalidatePath("/dokumen"); revalidatePath("/beranda");
  return toAction(r, "Input manual tersimpan");
}
