import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  /** Tombol aksi. Ponsel: turun di bawah judul, lebar penuh. */
  actions?: ReactNode;
};

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-h1">{title}</h1>
        {subtitle ? <p className="text-caption sm:text-sm">{subtitle}</p> : null}
      </div>
      {actions ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:[&>*]:w-auto [&>*]:w-full">{actions}</div>
      ) : null}
    </div>
  );
}
