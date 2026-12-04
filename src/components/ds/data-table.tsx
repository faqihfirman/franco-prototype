"use client";

import { Search, SearchX, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { DateRangePicker, type DateRange } from "@/components/ds/date-range-picker";
import { EmptyState } from "@/components/ds/empty-state";
import { PaginationBar } from "@/components/ds/pagination-bar";
import { ResponsiveTable, type Column, type SortState } from "@/components/ds/responsive-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type TableFilter<T> = {
  id: string;
  label: string;
  /** Nilai "all" selalu ditambahkan otomatis sebagai pilihan pertama. */
  allLabel: string;
  options: { value: string; label: string }[];
  match: (row: T, value: string) => boolean;
};

type DataTableProps<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  caption: string;
  /** Teks yang dicari untuk satu baris. */
  searchText: (row: T) => string;
  searchPlaceholder?: string;
  filters?: TableFilter<T>[];
  /** Filter rentang tanggal lewat kalender. `value` mengembalikan tanggal baris ("YYYY-MM-DD" atau ISO). */
  dateFilter?: { label: string; value: (row: T) => string };
  /** Nilai urut untuk kolom `sortable`. */
  sortValue?: (row: T, key: string) => string | number;
  pageSize?: number;
  pageSizeOptions?: number[];
  /** Isi sisi kanan toolbar sebelum pencarian, mis. tombol Ekspor. */
  actions?: ReactNode;
};

const ALL = "all";

/**
 * Tabel data gaya Filament: filter di kiri, pencarian di kanan, kepala kolom bisa diurutkan,
 * chip filter aktif, dan pagination. Di bawah md tabel menjadi daftar kartu.
 * Versi ini memproses data di klien (demo). Di halaman nyata, status filter, urutan,
 * dan halaman disimpan di URL dan diproses di server (lihat 02-design.md bagian 9).
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  searchText,
  searchPlaceholder = "Cari",
  filters = [],
  dateFilter,
  sortValue,
  pageSize: initialPageSize = 5,
  pageSizeOptions,
  actions,
}: DataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [range, setRange] = useState<DateRange>({});
  const [sort, setSort] = useState<SortState>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const active = filters.filter((f) => (values[f.id] ?? ALL) !== ALL);

  const result = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = rows.filter(
      (r) =>
        (q === "" || searchText(r).toLowerCase().includes(q)) &&
        (!dateFilter || !range.from || ((d) => d >= range.from! && d <= (range.to ?? range.from!))(dateFilter.value(r).slice(0, 10))) &&
        filters.every((f) => {
          const v = values[f.id] ?? ALL;
          return v === ALL || f.match(r, v);
        }),
    );
    if (sort && sortValue) {
      const dir = sort.dir === "asc" ? 1 : -1;
      out = [...out].sort((a, b) => {
        const x = sortValue(a, sort.key);
        const y = sortValue(b, sort.key);
        return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "id")) * dir;
      });
    }
    return out;
  }, [rows, query, values, range, dateFilter, sort, searchText, sortValue, filters]);

  const pages = Math.max(1, Math.ceil(result.length / pageSize));
  const current = Math.min(page, pages);
  const visible = result.slice((current - 1) * pageSize, current * pageSize);

  function setFilter(id: string, value: string) {
    setValues((v) => ({ ...v, [id]: value }));
    setPage(1);
  }
  function reset() {
    setQuery("");
    setValues({});
    setRange({});
    setPage(1);
  }
  function toggleSort(key: string) {
    setSort((s) => (s?.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : null));
  }

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 px-4 pb-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2 md:order-1">
          {filters.map((f) => {
            const items = [{ value: ALL, label: f.allLabel }, ...f.options];
            return (
              <Select key={f.id} value={values[f.id] ?? ALL} onValueChange={(v) => setFilter(f.id, v ?? ALL)} items={items}>
                <SelectTrigger aria-label={f.label} className="w-full xs:w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {items.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            );
          })}
          {dateFilter ? <DateRangePicker label={dateFilter.label} value={range} onChange={(r) => { setRange(r); setPage(1); }} className="xs:w-[21rem]" /> : null}
        </div>
        <div className="flex items-center gap-2 md:order-2">
          {actions}
          <div className="relative flex-1 md:w-72 md:flex-none">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              aria-label="Cari di tabel"
              placeholder={searchPlaceholder}
              className="pl-9"
            />
          </div>
        </div>
      </div>

      {active.length > 0 || query || range.from ? (
        <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
          {query ? <Chip label={`Cari: ${query}`} onRemove={() => setQuery("")} /> : null}
          {dateFilter && range.from ? <Chip label={`${dateFilter.label}: ${range.to && range.to !== range.from ? `${range.from} sampai ${range.to}` : range.from}`} onRemove={() => setRange({})} /> : null}
          {active.map((f) => (
            <Chip
              key={f.id}
              label={`${f.label}: ${f.options.find((o) => o.value === values[f.id])?.label ?? values[f.id]}`}
              onRemove={() => setFilter(f.id, ALL)}
            />
          ))}
          <Button variant="ghost" size="sm" onClick={reset} className="text-muted-foreground">
            Atur ulang
          </Button>
        </div>
      ) : null}

      <div className="border-t">
        {visible.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Tidak ada hasil"
            description="Coba kata kunci lain atau ubah filter."
            action={
              <Button variant="outline" onClick={reset}>
                Atur ulang filter
              </Button>
            }
          />
        ) : (
          <div className="pt-3 md:pt-0">
            <ResponsiveTable columns={columns} rows={visible} rowKey={rowKey} caption={caption} sort={sort} onSort={sortValue ? toggleSort : undefined} />
          </div>
        )}
      </div>

      <PaginationBar
        page={current}
        pageSize={pageSize}
        total={result.length}
        pageSizeOptions={pageSizeOptions}
        onPageChange={setPage}
        onPageSizeChange={(n) => {
          setPageSize(n);
          setPage(1);
        }}
      />
    </div>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex h-7 items-center gap-1 rounded-full border bg-muted pr-1 pl-3 text-xs font-medium">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Hapus ${label}`}
        className="grid size-5 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <X aria-hidden className="size-3" />
      </button>
    </span>
  );
}
