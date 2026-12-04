"use server";
import { revalidatePath } from "next/cache";
import { toAction, type ActionResult } from "@/app/_fe/result";
import * as delivery from "@/features/delivery";

export async function assignAction(salesOrderId: string, driverId: string, vehicleId: string): Promise<ActionResult> {
  const r = await delivery.assign({ salesOrderId, driverId, vehicleId });
  revalidatePath("/penugasan"); revalidatePath("/armada");
  return toAction(r, "Pengiriman ditugaskan");
}
