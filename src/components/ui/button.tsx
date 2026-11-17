import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BASE_BUTTON_CLASSES =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm px-4 text-[13px] font-semibold tracking-[0.02em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tertiary disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-tertiary text-on-tertiary hover:bg-primary",
  secondary: "border border-outline bg-surface text-primary hover:bg-surface-subtle",
  ghost: "bg-transparent text-primary hover:bg-surface-subtle",
  danger: "border border-error bg-surface text-error hover:bg-error hover:text-on-error",
};

/**
 * Generates DESIGN.md-compliant button classes for both <button> and <Link> controls.
 */
export function buttonClassName(variant: ButtonVariant = "primary", className = ""): string {
  return [BASE_BUTTON_CLASSES, VARIANT_CLASSES[variant], className].filter(Boolean).join(" ");
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

/**
 * Accessible editorial button primitive with a guaranteed 44px minimum tap target.
 */
export function Button({
  variant = "primary",
  type = "button",
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button type={type} className={buttonClassName(variant, className)} {...props}>
      {children}
    </button>
  );
}
