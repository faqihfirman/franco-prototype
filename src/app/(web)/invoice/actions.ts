"use server";
import { revalidatePath } from "next/cache";
import { toAction, type ActionResult } from "@/app/_fe/result";
import * as billing from "@/features/billing";
import type { GenerateInvoiceInput } from "@/features/billing/types";

function done(r: Parameters<typeof toAction>[0], msg: string): ActionResult {
  revalidatePath("/invoice"); revalidatePath("/beranda");
  return toAction(r, msg);
}
export async function generateInvoiceAction(i: GenerateInvoiceInput): Promise<ActionResult> {
  const r = await billing.generateInvoice(i);
  revalidatePath("/invoice"); revalidatePath("/beranda");
  return r.ok ? { ok: true, message: r.data.id } : toAction(r);
}
export async function issueInvoiceAction(id: string): Promise<ActionResult> { return done(await billing.issueInvoice(id), "Invoice diterbitkan"); }
export async function markPaidAction(id: string): Promise<ActionResult> { return done(await billing.markPaid(id), "Invoice ditandai lunas"); }
export async function previewInvoiceAction(i: GenerateInvoiceInput) { return billing.previewInvoice(i); }
