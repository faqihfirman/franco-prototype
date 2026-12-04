"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ActionResult } from "@/app/_fe/result";
import { BastPhotoUpload } from "@/components/forms/bast-photo-upload";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RoutePoints, ShipmentStatus } from "@/features/delivery/types";
import { acceptAction, finishAction, startAction } from "../actions";
import { LocationTracker } from "./location-tracker";

type Props = { shipmentId: string; status: ShipmentStatus; quantity: number; route: RoutePoints; bastId: string | null };

/** Tombol aksi driver sesuai status: Terima, Mulai (lalu kirim lokasi), Selesai (BAST terbit). */
export function DriverActions({ shipmentId, status, quantity, route, bastId }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [received, setReceived] = useState(String(quantity));
  const [receiver, setReceiver] = useState("");

  function go(fn: () => Promise<ActionResult>) {
    setError(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) return setError(r.error);
      router.refresh();
    });
  }
  const busy = pending ? <Loader2 aria-hidden className="animate-spin" /> : null;

  return (
    <div className="flex flex-col gap-3">
      {status === "STARTED" ? <LocationTracker shipmentId={shipmentId} route={route} /> : null}

      {status === "STARTED" ? (
        <Card className="gap-3 p-4">
          <p className="text-h2">Serah terima</p>
          <div className="flex flex-col gap-1.5"><Label htmlFor="recv">Jumlah diterima (L)</Label>
            <Input id="recv" type="number" inputMode="decimal" min="0" max={quantity} value={received} onChange={(e) => setReceived(e.target.value)} /></div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="rn">Nama penerima</Label>
            <Input id="rn" value={receiver} onChange={(e) => setReceiver(e.target.value)} /></div>
        </Card>
      ) : null}

      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}

      {status === "ASSIGNED" ? <Button size="lg" disabled={pending} onClick={() => go(() => acceptAction(shipmentId))}>{busy}Terima tugas</Button> : null}
      {status === "ACCEPTED" ? <Button size="lg" disabled={pending} onClick={() => go(() => startAction(shipmentId))}>{busy}Mulai pengiriman</Button> : null}
      {status === "STARTED" ? <Button size="lg" disabled={pending} onClick={() => go(() => finishAction(shipmentId, received, receiver))}>{busy}Selesai dan terbitkan BAST</Button> : null}
      {status === "COMPLETED" ? <p className="text-center text-sm text-muted-foreground">Pengiriman selesai. BAST menunggu tanda tangan Client.</p> : null}
      {status === "COMPLETED" && bastId ? <BastPhotoUpload bastId={bastId} /> : null}
    </div>
  );
}
