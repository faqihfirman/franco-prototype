import Link from "next/link";
import { DateRangeField } from "@/components/ds/date-range-picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const SELECT = "h-11 w-full rounded-lg border border-input bg-transparent px-3 text-field outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 lg:h-8";
const STATUS = [["SUBMITTED", "Diajukan"], ["VERIFIED", "Terverifikasi"], ["PROCESSING", "Diproses"], ["COMPLETED", "Selesai"], ["CANCELLED", "Dibatalkan"]];

type Opt = { id: string; name: string };

/** Filter laporan lewat query URL (GET), jadi bisa dibagikan dan diekspor. */
export function PoFilterForm({ values, clients, sites }: { values: Record<string, string | undefined>; clients: Opt[]; sites: Opt[] }) {
  return (
    <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7 [&>*]:min-w-0">
      <div className="flex flex-col gap-1.5 lg:col-span-2"><Label htmlFor="q">Cari</Label><Input id="q" name="q" defaultValue={values.q} placeholder="Nomor PO, client, atau cabang" /></div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="status">Status</Label>
        <select id="status" name="status" defaultValue={values.status ?? ""} className={SELECT}><option value="">Semua</option>{STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-2"><Label>Tanggal PO</Label><DateRangeField defaultFrom={values.from} defaultTo={values.to} label="Tanggal PO" /></div>
      {clients.length > 0 ? (
        <div className="flex flex-col gap-1.5"><Label htmlFor="client">Client</Label>
          <select id="client" name="client" defaultValue={values.client ?? ""} className={SELECT}><option value="">Semua</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      ) : null}
      {sites.length > 0 ? (
        <div className="flex flex-col gap-1.5"><Label htmlFor="site">Site</Label>
          <select id="site" name="site" defaultValue={values.site ?? ""} className={SELECT}><option value="">Semua</option>{sites.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      ) : null}
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
        <Button type="submit" className="flex-1">Terapkan</Button>
        <Link href="/laporan" className={buttonVariants({ variant: "ghost" })}>Atur ulang</Link>
      </div>
    </form>
  );
}
