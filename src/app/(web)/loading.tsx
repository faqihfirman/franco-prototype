import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Kerangka memuat berbentuk halaman asli: judul, deretan kartu, lalu tabel. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-6 sm:gap-8">
      <div className="flex flex-col gap-2"><Skeleton className="h-7 w-48" /><Skeleton className="h-4 w-72" /></div>
      <div className="grid grid-cols-1 gap-3 xs:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
      </div>
      <Card className="gap-3">
        {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="mx-(--card-spacing) h-8" />)}
      </Card>
    </div>
  );
}
