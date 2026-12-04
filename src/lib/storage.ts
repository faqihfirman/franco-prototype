import { put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Penyimpanan berkas, dengan urutan prioritas:
 * 1. Vercel Blob bila `BLOB_READ_WRITE_TOKEN` ada (cara paling mudah di Vercel, tanpa Supabase).
 * 2. Supabase Storage bila URL dan service role key dikonfigurasi (hanya di server).
 * 3. `public/uploads` di disk (hanya pengembangan lokal, disk Vercel hanya-baca).
 */
export type StoredFile = { url: string; fileName: string; mimeType: string; size: number };

const BUCKET = process.env.SUPABASE_BUCKET ?? "documents";
const safe = (n: string) => n.replace(/[^\w.\-]+/g, "_").slice(-80) || "berkas";

export async function saveFile(buf: Buffer, originalName: string, mimeType: string): Promise<StoredFile> {
  const name = `${new Date().getUTCFullYear()}/${randomUUID().slice(0, 8)}-${safe(originalName)}`;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`bast/${name}`, buf, { access: "public", contentType: mimeType, addRandomSuffix: false });
    return { url: blob.url, fileName: originalName, mimeType, size: buf.length };
  }
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (base && key) {
    const res = await fetch(`${base}/storage/v1/object/${BUCKET}/${name}`, {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": mimeType, "x-upsert": "false" }, body: new Uint8Array(buf),
    });
    if (!res.ok) throw new Error(`Gagal mengunggah ke Storage (${res.status})`);
    return { url: `${base}/storage/v1/object/public/${BUCKET}/${name}`, fileName: originalName, mimeType, size: buf.length };
  }
  const dir = path.join(process.cwd(), "public", "uploads", path.dirname(name));
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(process.cwd(), "public", "uploads", name), buf);
  return { url: `/uploads/${name}`, fileName: originalName, mimeType, size: buf.length };
}
