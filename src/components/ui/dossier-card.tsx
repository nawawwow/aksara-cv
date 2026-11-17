import type { ReactNode } from "react";

export interface DossierCardProps {
  title?: string;
  description?: string;
  action?: ReactNode;
  subtle?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Editorial container card following DESIGN.md tonal paper layering and 1px hairline borders.
 */
export function DossierCard({
  title,
  description,
  action,
  subtle = false,
  className = "",
  children,
}: DossierCardProps) {
  const surfaceClass = subtle ? "bg-surface-subtle" : "bg-surface";

  return (
    <section
      className={`rounded-md border border-outline p-6 text-on-surface ${surfaceClass} ${className}`.trim()}
    >
      {title || description || action ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-outline pb-4">
          <div className="space-y-1">
            {title ? (
              <h2 className="text-lg font-semibold tracking-[-0.01em] text-primary">{title}</h2>
            ) : null}
            {description ? <p className="text-sm text-secondary">{description}</p> : null}
          </div>
          {action ? <div>{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
