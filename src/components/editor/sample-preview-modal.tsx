"use client";

import { useEffect } from "react";
import { FilePlus2, X } from "lucide-react";
import { CvPreview } from "@/components/preview";
import { Button } from "@/components/ui";
import { SAMPLE_CV_DRAFTS, getSampleCvById } from "@/lib/cv-fixtures";

export interface SamplePreviewModalProps {
  sampleId: string | null;
  onSelectSample: (sampleId: string) => void;
  onUseAsNewDraft: (sampleId: string) => void;
  onClose: () => void;
}

/**
 * Distraction-free read-only A4 preview modal for browsing Indonesian Harvard CV examples
 * before deciding to copy one into the user's drafts.
 */
export function SamplePreviewModal({
  sampleId,
  onSelectSample,
  onUseAsNewDraft,
  onClose,
}: SamplePreviewModalProps) {
  useEffect(() => {
    if (!sampleId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sampleId, onClose]);

  if (!sampleId) return null;

  const sample = getSampleCvById(sampleId) ?? SAMPLE_CV_DRAFTS[0];
  if (!sample) return null;

  const cleanTitle = sample.draftTitle.replace(/^Contoh —\s*/, "");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau contoh CV: ${cleanTitle}`}
      className="no-print fixed inset-0 z-50 flex flex-col bg-primary/45 backdrop-blur-[1px] sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mx-auto flex h-full w-full max-w-[920px] flex-col overflow-hidden border border-outline bg-surface-subtle shadow-2xl sm:rounded-md">
        {/* Sticky Preview Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline bg-surface px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-secondary uppercase">
              Pratinjau Contoh
            </p>
            <h2 className="truncate text-sm font-bold text-primary sm:text-[15px]">{cleanTitle}</h2>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              onClick={() => onUseAsNewDraft(sample.id)}
              className="min-h-[40px] px-3.5 text-[13px]"
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              <span>Jadikan Draf Baru</span>
            </Button>
            <Button
              variant="ghost"
              onClick={onClose}
              aria-label="Tutup pratinjau contoh"
              className="min-h-[40px] px-2.5"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Quick Sample Switcher Strip */}
        <div
          role="tablist"
          aria-label="Pilih contoh CV lain"
          className="flex items-center gap-1.5 overflow-x-auto border-b border-outline/80 bg-neutral px-4 py-2 sm:px-5"
        >
          {SAMPLE_CV_DRAFTS.map((item) => {
            const active = item.id === sample.id;
            const label = item.draftTitle.replace(/^Contoh —\s*/, "");
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectSample(item.id)}
                className={`shrink-0 rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors ${
                  active
                    ? "border-primary bg-primary text-on-primary"
                    : "border-outline bg-surface text-secondary hover:border-primary/40 hover:text-primary"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Read-Only Pure Harvard A4 Sheet */}
        <div className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-6">
          <CvPreview doc={sample} />
        </div>
      </div>
    </div>
  );
}
