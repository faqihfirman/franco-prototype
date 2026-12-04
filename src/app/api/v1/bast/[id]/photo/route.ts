import { after, NextResponse, type NextRequest } from "next/server";
import { runOcrJob, uploadBastFile } from "@/features/ocr";
import { HTTP_STATUS, type ErrorCode } from "@/lib/result";
import { saveFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const err = (code: string, message: string, status: number) => NextResponse.json({ error: { code, message } }, { status });

/**
 * Unggah foto BAST (Driver atau Foreman). Unggahan selalu berhasil tanpa menunggu OCR:
 * berkas dicatat, antrean OCR dibuat, lalu pemrosesan berjalan setelah respons dikirim.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return err("VALIDATION", "Pilih foto BAST terlebih dahulu.", 400);
  if (!TYPES.has(file.type)) return err("VALIDATION", "Format foto harus JPG, PNG, atau WebP.", 400);
  if (file.size > MAX_BYTES) return err("VALIDATION", "Ukuran foto maksimal 5 MB.", 400);

  const stored = await saveFile(Buffer.from(await file.arrayBuffer()), file.name, file.type).catch(() => null);
  if (!stored) return err("INTERNAL", "Foto gagal disimpan. Coba lagi.", 500);

  const r = await uploadBastFile({ bastId: id, fileUrl: stored.url, fileName: stored.fileName, mimeType: stored.mimeType, fileSizeBytes: stored.size });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: HTTP_STATUS[r.error.code as ErrorCode] ?? 500 });

  after(() => runOcrJob(r.data.fileId).catch(() => {}));
  return NextResponse.json({ data: { ...r.data, ocrStatus: "PENDING" } }, { status: 201 });
}
