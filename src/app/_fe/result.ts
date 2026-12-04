import type { Result } from "@/lib/result";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

/** Mengubah Result BE menjadi hasil sederhana untuk komponen form klien. */
export function toAction<T>(r: Result<T>, message?: string): ActionResult {
  return r.ok ? { ok: true, message } : { ok: false, error: r.error.message };
}
