"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";

/**
 * Calm editorial floating action pill positioned at bottom-right of the editor canvas
 * (taking the former floating ZoomControls slot) linking to the distraction-free AI Interview page.
 */
export function InterviewFab() {
  return (
    <Link
      href="/wawancara"
      aria-label="Mulai Wawancara AI untuk membantu menyusun CV"
      className="no-print fixed right-4 bottom-4 z-30 inline-flex h-11 items-center gap-2 rounded-full border border-white/10 bg-primary px-4 text-[13px] font-semibold text-on-primary shadow-lg transition-colors hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tertiary"
    >
      <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
      <span>Wawancara AI</span>
    </Link>
  );
}
