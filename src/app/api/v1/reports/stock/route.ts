import { NextResponse } from "next/server";
import { stockReport } from "@/features/inventory";
import { csv } from "@/lib/csv";
import { HTTP_STATUS, type ErrorCode } from "@/lib/result";

export const dynamic = "force-dynamic";

export async function GET() {
  const r = await stockReport();
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: HTTP_STATUS[r.error.code as ErrorCode] ?? 500 });
  return csv("laporan-stok.csv", ["Site", "Kode", "Produk", "Saldo resmi", "Dialokasikan", "Tersedia", "Minimum", "Di bawah minimum"],
    r.data.map((x) => [x.siteName, x.skuCode, x.skuName, x.saldo, x.dialokasikan, x.tersedia, x.minQuantity, x.belowMin ? "ya" : "tidak"]));
}
