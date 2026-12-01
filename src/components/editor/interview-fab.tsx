"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";

/**
 * Calm editorial floating action button positioned at bottom-right of the editor canvas
 * (taking the former floating ZoomControls slot) linking to the distraction-free AI Interview page.
 * Renders as a compact 44x44px icon circle at rest and smoothly reveals the "Wawancara AI" label on hover/focus.
 */
export function InterviewFab() {
  return (
    <Link
      href="/wawancara"
      aria-label="Mulai Wawancara AI untuk membantu menyusun CV"
      className="group no-print fixed right-4 bottom-4 z-30 inline-flex h-11 min-w-11 items-center justify-center rounded-full border border-white/10 bg-primary px-[13px] text-[13px] font-semibold text-on-primary shadow-lg transition-colors duration-300 hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tertiary motion-reduce:transition-none"
    >
      <Sparkles
        className="h-4 w-4 shrink-0 text-emerald-400 transition-transform duration-300 ease-out group-hover:scale-110 group-hover:rotate-12 motion-reduce:transition-none"
        aria-hidden="true"
      />
      <span
        data-testid="interview-fab-label"
        className="grid grid-cols-[0fr] opacity-0 transition-[grid-template-columns,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:grid-cols-[1fr] group-hover:opacity-100 group-focus-visible:grid-cols-[1fr] group-focus-visible:opacity-100 motion-reduce:transition-none"
      >
        <span className="overflow-hidden whitespace-nowrap">
          <span className="inline-block pr-0.5 pl-2">Wawancara AI</span>
        </span>
      </span>
    </Link>
  );
}
