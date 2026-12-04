import { cn } from "@/lib/utils";

/** Logo gambar polos (`public/logo.svg`) dan nama. Ganti berkas gambar bila logo resmi tersedia. */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2 text-lg font-semibold", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="" aria-hidden className="size-8 shrink-0" />
      Franco
    </span>
  );
}
