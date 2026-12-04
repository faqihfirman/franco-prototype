import { cn } from "@/lib/utils";

type MiniBarsProps = {
  values: number[];
  className?: string;
};

/** Batang mini dekoratif (mis. jumlah per hari). Angka sebenarnya ada di teks kartu. */
export function MiniBars({ values, className }: MiniBarsProps) {
  const max = Math.max(...values, 1);
  return (
    <div aria-hidden className={cn("flex h-10 items-end gap-0.5", className)}>
      {values.map((v, i) => (
        <span
          key={i}
          className="min-w-0 flex-1 rounded-[1px] bg-muted-foreground/35"
          style={{ height: `${Math.max(8, (v / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}
