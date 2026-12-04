"use server";
import { revalidatePath } from "next/cache";
import { toAction, type ActionResult } from "@/app/_fe/result";
import * as docs from "@/features/documents";

function done(r: Parameters<typeof toAction>[0], msg: string): ActionResult {
  revalidatePath("/dokumen"); revalidatePath("/stok"); revalidatePath("/beranda");
  return toAction(r, msg);
}
export async function issueSppAction(salesOrderId: string): Promise<ActionResult> { return done(await docs.issueSpp({ salesOrderId }), "SPP terbit"); }
export async function issueDoAction(salesOrderId: string): Promise<ActionResult> { return done(await docs.issueDo({ salesOrderId }), "DO terbit"); }
export async function signBastAction(bastId: string): Promise<ActionResult> { return done(await docs.signBast({ bastId }), "BAST ditandatangani"); }
