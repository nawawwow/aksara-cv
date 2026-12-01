"use client";

import { useEffect, useState } from "react";
import { AlertCircle, X } from "lucide-react";

export interface ErrorToastItem {
  id: number;
  message: string;
}

export interface ErrorToastProps {
  toast: ErrorToastItem | null;
  durationMs?: number;
  onDismiss: () => void;
}

/**
 * Floating bottom-center Google Docs-style transient error toast (0px layout impact).
 * Auto-dismisses after `durationMs` (default 4s), pauses countdown on hover/focus,
 * and provides an instant manual close button.
 */
export function ErrorToast({ toast, durationMs = 4000, onDismiss }: ErrorToastProps) {
  const [pausedToastId, setPausedToastId] = useState<number | null>(null);
  const isPaused = toast !== null && pausedToastId === toast.id;

  useEffect(() => {
    if (!toast || isPaused) return;
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [toast, isPaused, durationMs, onDismiss]);

  useEffect(() => {
    if (!toast) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toast, onDismiss]);

  if (!toast) return null;

  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 sm:bottom-5">
      <div
        role="alert"
        aria-live="assertive"
        onMouseEnter={() => setPausedToastId(toast.id)}
        onMouseLeave={() => setPausedToastId(null)}
        onFocus={() => setPausedToastId(toast.id)}
        onBlur={() => setPausedToastId(null)}
        className="pointer-events-auto flex w-full max-w-md items-center gap-2.5 rounded-md border border-error/40 bg-primary px-3.5 py-2.5 text-[13px] font-medium text-on-primary shadow-xl sm:w-auto"
      >
        <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
        <span className="flex-1 leading-snug">{toast.message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi error"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-on-primary/75 transition-colors hover:bg-white/10 hover:text-on-primary focus-visible:outline-2 focus-visible:outline-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
