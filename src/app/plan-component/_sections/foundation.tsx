import { Card, CardContent } from "@/components/ui/card";
import { DOMAIN_LABEL, STATUS, type StatusDomain } from "@/lib/status";
import { StatusBadge } from "@/components/ds/status-badge";
import { cn } from "@/lib/utils";

const TYPE_SCALE = [
  { token: "text-kpi", phone: "24", wide: "28", weight: "600", sample: "1.234" },
  { token: "text-stat", phone: "20", wide: "24", weight: "600", sample: "10.000 L" },
  { token: "text-h1", phone: "20", wide: "24", weight: "600", sample: "Judul halaman" },
  { token: "text-h2", phone: "16", wide: "16", weight: "600", sample: "Judul kartu" },
  { token: "text-sm", phone: "14", wide: "14", weight: "400", sample: "Isi teks" },
  { token: "text-caption", phone: "12", wide: "12", weight: "400", sample: "Keterangan muted" },
  { token: "text-label", phone: "12", wide: "12", weight: "500", sample: "Label" },
  { token: "text-field", phone: "16", wide: "14", weight: "400", sample: "Isi input" },
] as const;

export function TypeScale() {
  return (
    <Card>
      <CardContent>
        <ul className="divide-y">
          {TYPE_SCALE.map((t) => (
            <li key={t.token} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
              <span className={cn(t.token)}>{t.sample}</span>
              <span className="text-caption tabular-nums">
                {t.token}, {t.phone}/{t.wide} px, bobot {t.weight}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

const SWATCHES = [
  { name: "primary", cls: "bg-primary" },
  { name: "brand-red", cls: "bg-brand-red" },
  { name: "brand-green", cls: "bg-brand-green" },
  { name: "foreground", cls: "bg-foreground" },
  { name: "muted", cls: "bg-muted border" },
  { name: "border", cls: "bg-border" },
  { name: "success", cls: "bg-success" },
  { name: "warning", cls: "bg-warning" },
  { name: "info", cls: "bg-info" },
  { name: "danger", cls: "bg-danger" },
  { name: "success-bg", cls: "bg-success-bg border" },
  { name: "warning-bg", cls: "bg-warning-bg border" },
  { name: "info-bg", cls: "bg-info-bg border" },
  { name: "danger-bg", cls: "bg-danger-bg border" },
] as const;

export function ColorSwatches() {
  return (
    <Card>
      <CardContent className="grid grid-cols-3 gap-3 xs:grid-cols-4 sm:grid-cols-5 lg:grid-cols-7">
        {SWATCHES.map((s) => (
          <div key={s.name} className="flex min-w-0 flex-col gap-1">
            <div className={cn("h-10 rounded-lg", s.cls)} />
            <span className="text-caption truncate">{s.name}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

const SPACING = [4, 8, 12, 16, 20, 24, 32] as const;
const SPACING_CLS: Record<number, string> = { 4: "w-1", 8: "w-2", 12: "w-3", 16: "w-4", 20: "w-5", 24: "w-6", 32: "w-8" };

export function SpacingRadius() {
  return (
    <Card>
      <CardContent className="grid gap-6 md:grid-cols-2">
        <ul className="flex flex-col gap-2">
          {SPACING.map((s) => (
            <li key={s} className="flex items-center gap-3">
              <span className="text-caption w-10 tabular-nums">{s} px</span>
              <span className={cn("h-3 rounded-sm bg-primary", SPACING_CLS[s])} />
            </li>
          ))}
        </ul>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="flex flex-col gap-1">
            <div className="h-14 rounded-lg border bg-muted" />
            <span className="text-caption">Kontrol 8</span>
          </div>
          <div className="flex flex-col gap-1">
            <div className="h-14 rounded-xl border bg-muted shadow-sm" />
            <span className="text-caption">Kartu 12</span>
          </div>
          <div className="flex flex-col gap-1">
            <div className="h-14 rounded-full border bg-muted" />
            <span className="text-caption">Pil</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function BadgeMatrix() {
  const domains = Object.keys(STATUS) as StatusDomain[];
  return (
    <div className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
      {domains.map((d) => (
        <Card key={d}>
          <CardContent className="flex flex-col gap-2">
            <p className="text-label text-muted-foreground">{DOMAIN_LABEL[d]}</p>
            <div className="flex flex-wrap gap-2">
              {Object.keys(STATUS[d]).map((v) => (
                <StatusBadge key={v} domain={d} value={v as never} />
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
