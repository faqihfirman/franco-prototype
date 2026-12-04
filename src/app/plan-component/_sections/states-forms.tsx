import { AlertCircle, Inbox } from "lucide-react";
import { ConfirmDialog } from "@/components/ds/confirm-dialog";
import { EmptyState } from "@/components/ds/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

export function ButtonsCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-h2">Tombol</CardTitle>
        <CardDescription>44 px di bawah lg, 32 px di lg ke atas</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button>Utama</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Batalkan</Button>
          <Button disabled>Nonaktif</Button>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <ConfirmDialog
            destructive
            trigger="Batalkan PO"
            title="Batalkan PO-2026-0111?"
            description="PO yang dibatalkan tidak dapat dikembalikan. Tindakan ini dicatat di audit log."
            confirmLabel="Ya, batalkan PO"
          />
          <ConfirmDialog
            trigger="Tanda tangan BAST"
            title="Tanda tangan BAST?"
            description="Setelah ditandatangani, stok dipotong dan SO selesai. Tindakan ini tidak dapat dibatalkan."
            confirmLabel="Tanda tangan"
          />
        </div>
      </CardContent>
    </Card>
  );
}

export function FormCard() {
  const sku = [{ value: "pertalite", label: "Pertalite (BBM)" }, { value: "avtur", label: "Avtur" }];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-h2">Form PO</CardTitle>
        <CardDescription>Label di atas, error di bawah input</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sku">Produk (SKU)</Label>
            <Select defaultValue="pertalite" items={sku}>
              <SelectTrigger id="sku" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {sku.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qty">Jumlah (L)</Label>
            <Input id="qty" inputMode="numeric" defaultValue="10.000" className="tabular-nums" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rcv">Penerima</Label>
            <Input id="rcv" placeholder="Nama penerima" aria-invalid="true" aria-describedby="rcv-err" />
            <p id="rcv-err" className="text-label text-danger">Nama penerima wajib diisi</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="note">Catatan</Label>
            <Textarea id="note" placeholder="Opsional" className="text-field" />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" className="sm:flex-1">Kirim PO</Button>
            <Button type="button" variant="outline">Batal</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export function StatesGrid() {
  return (
    <div className="grid gap-3 sm:gap-4 md:grid-cols-3">
      <Card>
        <CardContent className="flex flex-col gap-3" aria-busy="true" aria-label="Memuat">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </CardContent>
      </Card>
      <Card>
        <EmptyState
          icon={Inbox}
          title="Belum ada pesanan"
          description="Pesanan yang Anda buat akan muncul di sini."
          action={<Button variant="outline">Buat PO baru</Button>}
        />
      </Card>
      <Card>
        <EmptyState
          tone="danger"
          icon={AlertCircle}
          title="Gagal memuat data"
          description="Periksa koneksi lalu coba lagi."
          action={<Button variant="outline">Coba lagi</Button>}
        />
      </Card>
    </div>
  );
}
