"use client";

import { Camera, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

/** Unggah foto BAST. Berhasil begitu berkas tersimpan, OCR berjalan di belakang. */
export function BastPhotoUpload({ bastId, label = "Unggah foto BAST", size = "lg" }: { bastId: string; label?: string; size?: "default" | "lg" }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true); setMsg(null);
    const fd = new FormData();
    fd.set("file", file);
    try {
      const res = await fetch(`/api/v1/bast/${bastId}/photo`, { method: "POST", body: fd });
      const j = await res.json().catch(() => null);
      if (!res.ok) setMsg({ ok: false, text: j?.error?.message ?? "Unggah gagal." });
      else { setMsg({ ok: true, text: "Foto terunggah. Pembacaan OCR menyusul." }); router.refresh(); }
    } catch { setMsg({ ok: false, text: "Tidak ada koneksi. Coba lagi." }); }
    finally { setBusy(false); }
  }

  return (
    <div className="flex flex-col gap-2">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" onChange={onPick} aria-label={label} />
      <Button type="button" size={size} variant="outline" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 aria-hidden className="animate-spin" /> : <Camera aria-hidden />}{label}
      </Button>
      {msg ? <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-sm text-success" : "text-sm text-danger"}>{msg.text}</p> : null}
    </div>
  );
}
