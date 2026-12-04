import type { ReactNode } from "react";

type SectionProps = { id: string; title: string; description?: string; children: ReactNode };

export function Section({ id, title, description, children }: SectionProps) {
  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-3">
      <div>
        <h2 id={`${id}-title`} className="text-h2">
          {title}
        </h2>
        {description ? <p className="text-caption">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}
