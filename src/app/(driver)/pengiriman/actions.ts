"use server";
import { revalidatePath } from "next/cache";
import { toAction, type ActionResult } from "@/app/_fe/result";
import * as delivery from "@/features/delivery";

function done(r: Parameters<typeof toAction>[0], msg: string): ActionResult {
  revalidatePath("/pengiriman"); revalidatePath("/riwayat"); revalidatePath("/armada"); revalidatePath("/dokumen");
  return toAction(r, msg);
}
export async function acceptAction(id: string): Promise<ActionResult> { return done(await delivery.accept(id), "Tugas diterima"); }
export async function startAction(id: string): Promise<ActionResult> { return done(await delivery.start(id), "Pengiriman dimulai"); }
export async function finishAction(id: string, amountReceived: string, receiverName: string): Promise<ActionResult> {
  const n = amountReceived.trim() === "" ? undefined : Number(amountReceived);
  return done(await delivery.finish({ shipmentId: id, amountReceived: n, receiverName: receiverName.trim() || undefined }), "Pengiriman selesai, BAST terbit");
}
