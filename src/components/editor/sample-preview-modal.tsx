"use client";

import { useEffect, useRef, useState } from "react";
import { FilePlus2, X } from "lucide-react";
import { CvPreview } from "@/components/preview";
import { Button } from "@/components/ui";
import { SAMPLE_CV_DRAFTS, getSampleCvById } from "@/lib/cv-fixtures";
import type { CvDocument } from "@/lib/cv-schema";
import { A4_PAGE_HEIGHT_PX, A4_PAGE_WIDTH_PX } from "./use-a4-pagination";
import { useCanvasZoom } from "./use-canvas-zoom";

export interface SamplePreviewModalProps {
  sampleId: string | null;
  onSelectSample: (sampleId: string) => void;
  onUseAsNewDraft: (sampleId: string) => void;
  onClose: () => void;
}

function SamplePreviewDialog({
  sample,
  onSelectSample,
  onUseAsNewDraft,
  onClose,
}: {
  sample: CvDocument;
  onSelectSample: (sampleId: string) => void;
  onUseAsNewDraft: (sampleId: string) => void;
  onClose: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sheetMeasureRef = useRef<HTMLDivElement>(null);
  const [sheetHeight, setSheetHeight] = useState(A4_PAGE_HEIGHT_PX);

  const zoom = useCanvasZoom(stageRef, {
    paddingPx: 24,
    enableShortcuts: false,
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const el = sheetMeasureRef.current;
    if (!el || typeof window === "undefined") return;

    const measure = () => {
      const next = Math.max(A4_PAGE_HEIGHT_PX, Math.round(el.offsetHeight));
      setSheetHeight((prev) => (prev === next ? prev : next));
    };

    const rafId = window.requestAnimationFrame(measure);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(el);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [sample.id]);

  const cleanTitle = sample.draftTitle.replace(/^Contoh —\s*/, "");
  const scaledWidth = Math.round(A4_PAGE_WIDTH_PX * zoom.effectiveZoom);
  const scaledHeight = Math.round(sheetHeight * zoom.effectiveZoom);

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

        {/* Scrollable Read-Only Fixed 794px Actual-Fit Pure Harvard A4 Sheet */}
        <div ref={stageRef} className="flex-1 overflow-auto px-3 py-5 sm:px-6 sm:py-6">
          <div
            data-testid="sample-preview-zoom-viewport"
            data-zoom-percent={zoom.zoomPercent}
            style={{
              width: `${scaledWidth}px`,
              height: `${scaledHeight}px`,
            }}
            className="mx-auto"
          >
            <div
              ref={sheetMeasureRef}
              style={{
                width: `${A4_PAGE_WIDTH_PX}px`,
                transform: zoom.effectiveZoom === 1 ? undefined : `scale(${zoom.effectiveZoom})`,
                transformOrigin: "top left",
              }}
            >
              <CvPreview doc={sample} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Distraction-free read-only actual-fit 794px A4 preview modal for browsing Indonesian Harvard CV
 * examples before deciding to copy one into the user's drafts.
 */
export function SamplePreviewModal({
  sampleId,
  onSelectSample,
  onUseAsNewDraft,
  onClose,
}: SamplePreviewModalProps) {
  if (!sampleId) return null;

  const sample = getSampleCvById(sampleId) ?? SAMPLE_CV_DRAFTS[0];
  if (!sample) return null;

  return (
    <SamplePreviewDialog
      sample={sample}
      onSelectSample={onSelectSample}
      onUseAsNewDraft={onUseAsNewDraft}
      onClose={onClose}
    />
  );
}
