import { NextResponse } from "next/server";
import { fleetOverview } from "@/features/delivery";
import { HTTP_STATUS, type ErrorCode } from "@/lib/result";

export const dynamic = "force-dynamic";

/** Posisi terakhir armada berjalan. Dipolling peta Management tiap 5 detik. */
export async function GET() {
  const r = await fleetOverview();
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: HTTP_STATUS[r.error.code as ErrorCode] ?? 500 });
  return NextResponse.json({ data: r.data });
}
