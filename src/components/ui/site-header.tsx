import Link from "next/link";
import { buttonClassName } from "./button";

export type AppRoutePath = "/" | "/buat-cv" | "/template-ats" | "/cek-ats";

export interface SiteHeaderProps {
  activePath?: AppRoutePath;
}

/**
 * Shared top navigation bar hidden during A4 print exports.
 */
export function SiteHeader({ activePath }: SiteHeaderProps) {
  const navLinkClass = (path: AppRoutePath) =>
    buttonClassName(
      "secondary",
      activePath === path ? "border-tertiary bg-surface-subtle text-tertiary" : ""
    );

  return (
    <header className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-outline pb-5">
      <Link
        href="/"
        className="inline-flex min-h-[44px] items-center gap-2 text-xl font-bold tracking-tight text-primary"
      >
        <span>AksaraCV</span>
        <span className="hidden rounded-sm border border-outline bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-secondary sm:inline-block">
          ATS STUDIO
        </span>
      </Link>

      <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-2 sm:gap-3">
        <Link href="/template-ats" className={navLinkClass("/template-ats")}>
          Template ATS
        </Link>
        <Link href="/cek-ats" className={navLinkClass("/cek-ats")}>
          Cek Skor ATS
        </Link>
        <Link href="/buat-cv" className={buttonClassName("primary")}>
          {activePath === "/buat-cv" ? "Editor CV" : "Buat CV Gratis"}
        </Link>
      </nav>
    </header>
  );
}
