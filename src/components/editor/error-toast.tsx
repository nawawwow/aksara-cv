"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

export interface ErrorToastAction {
  label: string;
  onClick: () => void;
}

export interface ErrorToastItem {
  id: number;
  message: string;
  tone?: "error" | "success";
  action?: ErrorToastAction;
}

export interface ErrorToastProps {
  toast: ErrorToastItem | null;
  durationMs?: number;
  onDismiss: () => void;
}

/**
 * Floating bottom-center Google Docs-style transient feedback toast (0px layout impact).
 * Defaults to error styling (`role="alert"`), and optionally supports success notifications
 * (`tone: "success"`, `role="status"`) with an inline action button (e.g. 1-step Undo).
 * Auto-dismisses after `durationMs`, pauses countdown on hover/focus, and supports manual close.
 */
export function ErrorToast({ toast, durationMs, onDismiss }: ErrorToastProps) {
  const [pausedToastId, setPausedToastId] = useState<number | null>(null);
  const isPaused = toast !== null && pausedToastId === toast.id;
  const effectiveDurationMs = durationMs ?? (toast?.action ? 6000 : 4000);

  useEffect(() => {
    if (!toast || isPaused) return;
    const timer = window.setTimeout(onDismiss, effectiveDurationMs);
    return () => window.clearTimeout(timer);
  }, [toast, isPaused, effectiveDurationMs, onDismiss]);

  useEffect(() => {
    if (!toast) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isSuccess = toast.tone === "success";

  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 sm:bottom-5">
      <div
        role={isSuccess ? "status" : "alert"}
        aria-live={isSuccess ? "polite" : "assertive"}
        onMouseEnter={() => setPausedToastId(toast.id)}
        onMouseLeave={() => setPausedToastId(null)}
        onFocus={() => setPausedToastId(toast.id)}
        onBlur={() => setPausedToastId(null)}
        className={`pointer-events-auto flex w-full max-w-md items-center gap-2.5 rounded-md border bg-primary px-3.5 py-2.5 text-[13px] font-medium text-on-primary shadow-xl sm:w-auto ${
          isSuccess ? "border-emerald-on-dark/40" : "border-error/40"
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-on-dark" aria-hidden="true" />
        ) : (
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
        )}
        <span className="flex-1 leading-snug">{toast.message}</span>
        {toast.action ? (
          <button
            type="button"
            onClick={() => {
              toast.action?.onClick();
              onDismiss();
            }}
            className="inline-flex min-h-[28px] shrink-0 items-center rounded-sm border border-white/20 bg-white/10 px-2.5 text-[12px] font-semibold text-on-primary transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
          >
            {toast.action.label}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onDismiss}
          aria-label={isSuccess ? "Tutup notifikasi" : "Tutup notifikasi error"}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-on-primary/75 transition-colors hover:bg-white/10 hover:text-on-primary focus-visible:outline-2 focus-visible:outline-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
