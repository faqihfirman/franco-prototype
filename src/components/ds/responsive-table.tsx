import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** title: judul kartu di ponsel. status: sisi kanan judul. field: baris label dan nilai. */
  role?: "title" | "status" | "field";
  className?: string;
  /** Judul kolom bisa diklik untuk mengurutkan (hanya tabel md ke atas). */
  sortable?: boolean;
};

export type SortState = { key: string; dir: "asc" | "desc" } | null;

type ResponsiveTableProps<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  caption: string;
  sort?: SortState;
  onSort?: (key: string) => void;
};

/** Tabel nyata di md ke atas, satu kartu per baris di bawah md. Tanpa scroll horizontal. */
export function ResponsiveTable<T>({ columns, rows, rowKey, caption, sort, onSort }: ResponsiveTableProps<T>) {
  const title = columns.find((c) => c.role === "title") ?? columns[0];
  const status = columns.find((c) => c.role === "status");
  const fields = columns.filter((c) => c !== title && c !== status);

  return (
    <>
      <div className="hidden md:block">
        <Table>
          <caption className="sr-only">{caption}</caption>
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead
                  key={c.key}
                  aria-sort={sort?.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                  className={cn("text-label text-muted-foreground", c.className)}
                >
                  {c.sortable && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(c.key)}
                      className="-mx-2 inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      {c.header}
                      {sort?.key === c.key ? (
                        sort.dir === "asc" ? <ArrowUp aria-hidden className="size-3.5 text-foreground" /> : <ArrowDown aria-hidden className="size-3.5 text-foreground" />
                      ) : (
                        <ChevronsUpDown aria-hidden className="size-3.5 opacity-50" />
                      )}
                    </button>
                  ) : (
                    c.header
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {rows.map((row) => (
              <TableRow key={rowKey(row)} className="hover:bg-muted/50">
                {columns.map((c) => (
                  <TableCell key={c.key} className={cn("whitespace-normal", c.className)}>
                    {c.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="flex flex-col gap-3 px-4 pb-4 md:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li key={rowKey(row)}>
            <Card size="sm" className="gap-2 bg-muted/40 shadow-none">
              <div className="flex items-start justify-between gap-2 px-(--card-spacing)">
                <span className="min-w-0 text-sm font-medium">{title.cell(row)}</span>
                {status ? status.cell(row) : null}
              </div>
              <dl className="flex flex-col gap-1.5 px-(--card-spacing)">
                {fields.map((c) => (
                  <div key={c.key} className="flex items-baseline justify-between gap-3">
                    <dt className="text-caption shrink-0">{c.header}</dt>
                    <dd className="min-w-0 text-right text-sm tabular-nums break-words">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}
