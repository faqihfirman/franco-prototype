import { NextResponse, type NextRequest } from "next/server";
import { pushLocation } from "@/features/delivery";
import { HTTP_STATUS, type ErrorCode } from "@/lib/result";

export const dynamic = "force-dynamic";

/** Driver mengirim lokasi periodik saat pengiriman STARTED. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { latitude?: number; longitude?: number; speedKmh?: number | null; recordedAt?: string; simulated?: boolean };
  const r = await pushLocation({ shipmentId: id, latitude: Number(body.latitude), longitude: Number(body.longitude), speedKmh: body.speedKmh ?? null, recordedAt: body.recordedAt, simulated: body.simulated === true });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: HTTP_STATUS[r.error.code as ErrorCode] ?? 500 });
  return NextResponse.json({ data: r.data }, { status: 201 });
}
