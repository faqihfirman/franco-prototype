import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { StatusTone } from "@/lib/status";

export type AlertItem = {
  id: string;
  icon: LucideIcon;
  tone: Exclude<StatusTone, "neutral">;
  title: string;
  description: string;
  time: string;
  actionLabel: string;
  href: string;
};

const ICON_TONE: Record<AlertItem["tone"], string> = {
  info: "bg-info-bg text-info-fg",
  warning: "bg-warning-bg text-warning-fg",
  success: "bg-success-bg text-success-fg",
  danger: "bg-danger-bg text-danger-fg",
};

export function AlertList({ items }: { items: AlertItem[] }) {
  return (
    <ul className="divide-y divide-border">
      {items.map(({ id, icon: Icon, tone, title, description, time, actionLabel, href }) => (
        <li key={id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
          <span
            className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-md", ICON_TONE[tone])}
          >
            <Icon aria-hidden className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{title}</p>
            <p className="text-caption">{description}</p>
            <p className="text-caption">{time}</p>
          </div>
          <a
            href={href}
            className="-my-2 inline-flex min-h-11 min-w-11 items-center justify-end text-sm font-medium text-primary hover:underline lg:min-h-8"
          >
            {actionLabel}
          </a>
        </li>
      ))}
    </ul>
  );
}
