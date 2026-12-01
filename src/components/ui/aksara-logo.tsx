import type { SVGProps } from "react";

export type AksaraMarkVariant = "badge" | "mark" | "seal";
export type AksaraLogoTheme = "light" | "dark" | "mono";
export type AksaraLogoSize = "sm" | "md" | "lg" | "responsive";

export interface AksaraMarkProps extends Omit<SVGProps<SVGSVGElement>, "width" | "height"> {
  /** Visual container treatment: dark charcoal badge tile, open mark, or emerald seal tile. */
  variant?: AksaraMarkVariant;
  /** Surface theme that governs WCAG 2.2 AA foreground & emerald calibration. */
  theme?: AksaraLogoTheme;
  /** Rendered square size in pixels. */
  size?: number;
}

/**
 * "Segel Aksara" — AksaraCV's Nib-A monogram fused with the Harvard horizontal baseline rule.
 * Uses #24B47E (6.68:1 AA) on #111827 dark tiles and #0D6E4F (6.25:1 AA) on light paper.
 */
export function AksaraMark({
  variant = "badge",
  theme = "light",
  size = 36,
  className = "",
  ...rest
}: AksaraMarkProps) {
  const isBadge = variant === "badge";
  const isSeal = variant === "seal";

  const tileFill = isSeal ? "#0D6E4F" : isBadge ? "#111827" : null;
  const nibFill = isBadge || isSeal ? "#FFFFFF" : theme === "dark" ? "#FFFFFF" : "#111827";
  const accentFill = isSeal
    ? "#FFFFFF"
    : theme === "mono"
      ? nibFill
      : isBadge || theme === "dark"
        ? "#24B47E"
        : "#0D6E4F";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`.trim()}
      {...rest}
    >
      {tileFill ? <rect width="64" height="64" rx="12" fill={tileFill} /> : null}
      <path
        d="M30.25 10 L13 46.5 L21.75 46.5 L28.25 32.5 A4.25 4.25 0 0 1 30.25 26.25 Z"
        fill={nibFill}
      />
      <path
        d="M33.75 10 L51 46.5 L42.25 46.5 L35.75 32.5 A4.25 4.25 0 0 0 33.75 26.25 Z"
        fill={nibFill}
      />
      <circle cx="32" cy="30" r="2.75" fill={accentFill} />
      <rect x="13" y="50.5" width="38" height="4.5" fill={accentFill} />
    </svg>
  );
}

export interface AksaraLogoProps {
  /** Horizontal lockup size preset. */
  size?: AksaraLogoSize;
  /** Mark treatment next to the wordmark. */
  markVariant?: AksaraMarkVariant;
  /** Light or dark surface theme. */
  theme?: AksaraLogoTheme;
  className?: string;
}

const SIZE_MAP: Record<
  AksaraLogoSize,
  { markPx: number; markClass: string; textClass: string; gapClass: string }
> = {
  sm: { markPx: 32, markClass: "h-8 w-8", textClass: "text-sm", gapClass: "gap-2" },
  md: { markPx: 36, markClass: "h-9 w-9", textClass: "text-base", gapClass: "gap-2.5" },
  lg: { markPx: 44, markClass: "h-11 w-11", textClass: "text-xl", gapClass: "gap-3" },
  responsive: {
    markPx: 36,
    markClass: "h-7 w-7 sm:h-8 sm:w-8 md:h-9 md:w-9",
    textClass: "text-[14px] sm:text-[15px] md:text-base",
    gapClass: "gap-1.5 sm:gap-2 md:gap-2.5",
  },
};

/**
 * Primary horizontal AksaraCV brand lockup pairing the Segel Aksara mark with
 * the two-tone Plus Jakarta Sans wordmark.
 */
export function AksaraLogo({
  size = "md",
  markVariant = "badge",
  theme = "light",
  className = "",
}: AksaraLogoProps) {
  const { markPx, markClass, textClass, gapClass } = SIZE_MAP[size];
  const baseTextColor = theme === "dark" ? "text-white" : "text-primary";
  const cvAccentColor =
    theme === "mono" ? baseTextColor : theme === "dark" ? "text-emerald-on-dark" : "text-tertiary";

  return (
    <span className={`inline-flex items-center ${gapClass} ${className}`.trim()}>
      <AksaraMark variant={markVariant} theme={theme} size={markPx} className={markClass} />
      <span className={`${textClass} font-extrabold tracking-tight ${baseTextColor}`}>
        Aksara
        <span className={`font-bold tracking-normal ${cvAccentColor}`}>CV</span>
      </span>
    </span>
  );
}
