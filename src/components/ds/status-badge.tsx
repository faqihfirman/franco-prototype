import { Badge } from "@/components/ui/badge";
import {
  getStatus,
  TONE_CLASS,
  type StatusDomain,
  type StatusValue,
} from "@/lib/status";
import { cn } from "@/lib/utils";

type StatusBadgeProps<D extends StatusDomain> = {
  domain: D;
  value: StatusValue<D>;
  className?: string;
};

/** Lencana status. Teks Indonesia di layar, nilai enum mentah hanya di `title`. */
export function StatusBadge<D extends StatusDomain>({
  domain,
  value,
  className,
}: StatusBadgeProps<D>) {
  const { tone, label } = getStatus(domain, value);
  return (
    <Badge
      variant="outline"
      title={value}
      className={cn("h-6 px-2.5", TONE_CLASS[tone], className)}
    >
      {label}
    </Badge>
  );
}
