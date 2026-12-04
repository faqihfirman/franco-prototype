"use server";
import { revalidatePath } from "next/cache";
import { toAction, type ActionResult } from "@/app/_fe/result";
import * as ord from "@/features/ordering";

export type PoPayload = {
  clientId?: string; clientBranchId: string; siteId: string; poDate?: string;
  recipientName?: string; recipientPhone?: string; recipientAddress?: string; notes?: string;
  items: { skuId: string; quantity: number }[];
};

export async function createPoAction(p: PoPayload): Promise<ActionResult> {
  const r = await ord.createPo({
    ...p,
    poDate: p.poDate || undefined,
    recipientName: p.recipientName || null, recipientPhone: p.recipientPhone || null,
    recipientAddress: p.recipientAddress || null, notes: p.notes || null,
  });
  revalidatePath("/pesanan");
  return r.ok ? { ok: true, message: r.data.id } : toAction(r);
}

export async function updatePoAction(id: string, p: Omit<PoPayload, "clientId">): Promise<ActionResult> {
  const r = await ord.updatePo({
    ...p, id,
    poDate: p.poDate || undefined,
    recipientName: p.recipientName || null, recipientPhone: p.recipientPhone || null,
    recipientAddress: p.recipientAddress || null, notes: p.notes || null,
  });
  revalidatePath("/pesanan"); revalidatePath(`/pesanan/${id}`);
  return r.ok ? { ok: true, message: r.data.id } : toAction(r);
}

export async function cancelPoAction(id: string, note?: string): Promise<ActionResult> {
  const r = await ord.cancelPo({ id, note });
  revalidatePath("/pesanan"); revalidatePath(`/pesanan/${id}`);
  return toAction(r);
}
export async function verifyPoAction(poId: string): Promise<ActionResult> {
  const r = await ord.verifyPo({ poId });
  revalidatePath("/pesanan"); revalidatePath(`/pesanan/${poId}`);
  return toAction(r);
}
export async function splitAction(poId: string, groups: { transporterId: string; poItemIds: string[] }[]): Promise<ActionResult> {
  const r = await ord.splitToSo({ poId, groups });
  revalidatePath("/pesanan"); revalidatePath(`/pesanan/${poId}`);
  return toAction(r);
}
