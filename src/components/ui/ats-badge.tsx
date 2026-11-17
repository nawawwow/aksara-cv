import type { ReactNode } from "react";

export type AtsBadgeVariant = "pass" | "warn" | "error" | "neutral";

const BADGE_VARIANTS: Record<AtsBadgeVariant, string> = {
  pass: "bg-tertiary text-on-tertiary",
  warn: "bg-warning text-on-warning",
  error: "bg-error text-on-error",
  neutral: "border border-outline bg-surface-subtle text-primary",
};

export interface AtsBadgeProps {
  variant?: AtsBadgeVariant;
  className?: string;
  children: ReactNode;
}

/**
 * Monospace tabular-nums pill badge reserved for ATS scores and status metrics.
 */
export function AtsBadge({ variant = "neutral", className = "", children }: AtsBadgeProps) {
  return (
    <span
      className={`tabular-metric inline-flex items-center rounded-full px-3 py-1 font-mono text-[13px] leading-[1.2] font-medium tracking-[0.04em] ${BADGE_VARIANTS[variant]} ${className}`.trim()}
    >
      {children}
    </span>
  );
}
