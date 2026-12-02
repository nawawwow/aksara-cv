"use client";

import { useRef } from "react";
import { X } from "lucide-react";
import { AtsTelemetryPanel } from "@/components/ats";
import { Button } from "@/components/ui";
import type { CvDocument } from "@/lib/cv-schema";
import { useDialogA11y } from "./use-dialog-a11y";

export interface AtsDrawerProps {
  open: boolean;
  doc: CvDocument;
  jobDescription: string;
  onJobDescriptionChange: (jd: string) => void;
  onOptimizeWeakBullet?: () => void;
  onClose: () => void;
}

/**
 * Slide-over right drawer displaying live ATS diagnostics and Job Description keyword matcher
 * while keeping the centered A4 Harvard canvas distraction-free.
 */
export function AtsDrawer({
  open,
  doc,
  jobDescription,
  onJobDescriptionChange,
  onOptimizeWeakBullet,
  onClose,
}: AtsDrawerProps) {
  const panelRef = useRef<HTMLElement>(null);

  useDialogA11y({
    open,
    containerRef: panelRef,
    onClose,
  });

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panel Skor ATS dan Pencocokan Lowongan"
      className="no-print fixed inset-0 z-50 flex justify-end bg-primary/30 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        ref={panelRef}
        tabIndex={-1}
        className="flex h-full w-full max-w-md flex-col border-l border-outline bg-neutral shadow-2xl focus:outline-none"
      >
        <div className="flex items-center justify-between border-b border-outline bg-surface px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-primary">Diagnostik ATS &amp; Kata Kunci</h2>
            <p className="text-xs text-secondary">Skor diperbarui otomatis saat Anda mengetik</p>
          </div>
          <Button variant="ghost" onClick={onClose} aria-label="Tutup panel skor ATS">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <AtsTelemetryPanel
            cvInput={doc}
            jobDescription={jobDescription}
            onJobDescriptionChange={onJobDescriptionChange}
            onOptimizeWeakBullet={onOptimizeWeakBullet}
            showInterviewAction
            compact
          />
        </div>
      </aside>
    </div>
  );
}
