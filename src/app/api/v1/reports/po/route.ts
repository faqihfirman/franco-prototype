import { NextResponse, type NextRequest } from "next/server";
import type { PoStatus } from "@/features/ordering/types";
import { searchPo } from "@/features/reporting";
import { csv } from "@/lib/csv";
import { HTTP_STATUS, type ErrorCode } from "@/lib/result";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const r = await searchPo({ q: p.get("q") ?? undefined, status: (p.get("status") || undefined) as PoStatus | undefined, from: p.get("from") || undefined, to: p.get("to") || undefined, clientId: p.get("client") || undefined, siteId: p.get("site") || undefined, pageSize: 100 });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: HTTP_STATUS[r.error.code as ErrorCode] ?? 500 });
  return csv("laporan-po.csv", ["No. PO", "Status", "Tahap", "Tanggal", "Client", "Cabang", "Site", "Total (L)", "Item", "SO"],
    r.data.rows.map((x) => [x.poNumber, x.status, x.progress, x.poDate, x.clientName, x.branchName, x.siteName, x.totalQuantity, x.itemCount, x.soCount]));
}
