"use client";

import { useRef } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui";
import { useDialogA11y } from "./use-dialog-a11y";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: "danger" | "primary";
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible alertdialog confirmation modal guarding irreversible document-level actions
 * such as clearing the active CV sheet or deleting a saved draft.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Batal",
  variant = "danger",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useDialogA11y({
    open,
    containerRef: panelRef,
    onClose: onCancel,
  });

  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="aksara-confirm-dialog-title"
      aria-describedby="aksara-confirm-dialog-desc"
      className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-primary/45 p-4 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="w-full max-w-md rounded-md border border-outline bg-surface p-5 shadow-2xl focus:outline-none"
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
              variant === "danger" ? "bg-error/10 text-error" : "bg-tertiary/10 text-tertiary"
            }`}
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="aksara-confirm-dialog-title" className="text-[15px] font-bold text-primary">
              {title}
            </h2>
            <p
              id="aksara-confirm-dialog-desc"
              className="mt-1 text-[13px] leading-relaxed text-secondary"
            >
              {description}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={onCancel} className="min-h-[40px] px-3.5">
            {cancelLabel}
          </Button>
          <Button
            variant={variant === "danger" ? "danger" : "primary"}
            onClick={onConfirm}
            className="min-h-[40px] px-3.5"
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
