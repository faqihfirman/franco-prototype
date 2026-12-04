import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ds/empty-state";
import { Card } from "@/components/ui/card";
import type { Result } from "@/lib/result";

/** Kartu berisi tabel dengan padding atas, dipakai semua halaman daftar. */
export function TableCard({ children }: { children: ReactNode }) {
  return <Card className="gap-0 px-0 pt-4">{children}</Card>;
}

export function ErrorState({ message }: { message: string }) {
  return <Card><EmptyState tone="danger" icon={AlertTriangle} title="Data tidak dapat dimuat" description={message} /></Card>;
}

/** Bila Result gagal tampilkan error, bila berhasil render children dengan datanya. */
export function WithData<T>({ result, children }: { result: Result<T>; children: (data: T) => ReactNode }) {
  return result.ok ? <>{children(result.data)}</> : <ErrorState message={result.error.message} />;
}
