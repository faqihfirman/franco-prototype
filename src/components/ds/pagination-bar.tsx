"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

type PaginationBarProps = {
  page: number; // mulai dari 1
  pageSize: number;
  total: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
};

/** Daftar halaman dengan elipsis: 1 ... 4 5 6 ... 12. */
function pageWindow(page: number, pages: number): (number | "gap")[] {
  if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, page, page - 1, page + 1]);
  const list = [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  list.forEach((n, i) => {
    if (i > 0 && n - list[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

/** Pagination gaya Filament: ringkasan hasil, jumlah per halaman, dan nomor halaman. */
export function PaginationBar({
  page,
  pageSize,
  total,
  pageSizeOptions = [5, 10, 25],
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const items = pageWindow(page, pages);

  return (
    <div className="flex flex-col gap-3 border-t px-4 py-3 md:flex-row md:items-center md:justify-between">
      <p className="text-caption tabular-nums" aria-live="polite">
        Menampilkan {formatNumber(from)} sampai {formatNumber(to)} dari {formatNumber(total)} hasil
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex items-center gap-2">
          <span className="text-caption">Per halaman</span>
          <Select
            value={String(pageSize)}
            onValueChange={(v) => onPageSizeChange(Number(v))}
            items={pageSizeOptions.map((n) => ({ value: String(n), label: String(n) }))}
          >
            <SelectTrigger className="w-20" aria-label="Jumlah baris per halaman">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pageSizeOptions.map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <nav aria-label="Halaman" className="flex items-center gap-1">
          <Button variant="outline" size="icon" aria-label="Halaman pertama" disabled={page <= 1} onClick={() => onPageChange(1)} className="hidden sm:inline-flex">
            <ChevronsLeft aria-hidden className="size-4" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Halaman sebelumnya" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft aria-hidden className="size-4" />
          </Button>
          <span className="text-caption px-2 tabular-nums sm:hidden">
            {page} dari {pages}
          </span>
          <div className="hidden items-center gap-1 sm:flex">
            {items.map((it, i) =>
              it === "gap" ? (
                <span key={`g${i}`} aria-hidden className="text-caption w-6 text-center">
                  ...
                </span>
              ) : (
                <Button
                  key={it}
                  variant={it === page ? "default" : "ghost"}
                  size="icon"
                  aria-label={`Halaman ${it}`}
                  aria-current={it === page ? "page" : undefined}
                  onClick={() => onPageChange(it)}
                  className={cn("tabular-nums", it !== page && "text-muted-foreground")}
                >
                  {it}
                </Button>
              ),
            )}
          </div>
          <Button variant="outline" size="icon" aria-label="Halaman berikutnya" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
            <ChevronRight aria-hidden className="size-4" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Halaman terakhir" disabled={page >= pages} onClick={() => onPageChange(pages)} className="hidden sm:inline-flex">
            <ChevronsRight aria-hidden className="size-4" />
          </Button>
        </nav>
      </div>
    </div>
  );
}
