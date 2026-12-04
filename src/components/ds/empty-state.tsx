import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  tone?: "default" | "danger";
};

/** Dipakai untuk keadaan kosong dan keadaan error. */
export function EmptyState({ icon: Icon, title, description, action, tone = "default" }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <span
        className={
          tone === "danger"
            ? "grid size-10 place-items-center rounded-full bg-danger-bg text-danger-fg"
            : "grid size-10 place-items-center rounded-full bg-muted text-muted-foreground"
        }
      >
        <Icon aria-hidden className="size-5" />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-h2">{title}</p>
        <p className="text-caption">{description}</p>
      </div>
      {action}
    </div>
  );
}
