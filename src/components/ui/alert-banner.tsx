import type { ReactNode } from "react";

export type AlertBannerVariant = "error" | "warning" | "info" | "success";

const ALERT_STYLES: Record<AlertBannerVariant, string> = {
  error: "bg-error text-on-error",
  warning: "bg-warning text-on-warning",
  info: "border border-outline bg-surface-subtle text-primary",
  success: "bg-tertiary text-on-tertiary",
};

export interface AlertBannerProps {
  variant?: AlertBannerVariant;
  className?: string;
  children: ReactNode;
}

/**
 * Inline notification banner with accessible live-region roles.
 */
export function AlertBanner({ variant = "info", className = "", children }: AlertBannerProps) {
  const role = variant === "error" || variant === "warning" ? "alert" : "status";

  return (
    <div
      role={role}
      className={`rounded-sm p-4 text-[13px] leading-[1.4] font-semibold tracking-[0.02em] ${ALERT_STYLES[variant]} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
