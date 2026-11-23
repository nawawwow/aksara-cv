"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, FilePlus2, X } from "lucide-react";
import { CvPreview } from "@/components/preview";
import { Button } from "@/components/ui";
import { SAMPLE_CV_DRAFTS, getSampleCvById } from "@/lib/cv-fixtures";
import type { CvDocument } from "@/lib/cv-schema";
import { A4_PAGE_HEIGHT_PX, A4_PAGE_WIDTH_PX } from "./use-a4-pagination";
import { useCanvasZoom } from "./use-canvas-zoom";
import { useDialogA11y } from "./use-dialog-a11y";
import { ZoomControls } from "./zoom-controls";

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
  const dialogPanelRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const sheetMeasureRef = useRef<HTMLDivElement>(null);
  const sampleMenuRef = useRef<HTMLDivElement>(null);
  const [sheetHeight, setSheetHeight] = useState(A4_PAGE_HEIGHT_PX);
  const [sampleMenuOpen, setSampleMenuOpen] = useState(false);

  const zoom = useCanvasZoom(stageRef, {
    paddingPx: 24,
    enableShortcuts: true,
  });

  useDialogA11y({
    open: true,
    containerRef: dialogPanelRef,
    onClose,
    canCloseOnEscape: !sampleMenuOpen,
  });

  useEffect(() => {
    if (!sampleMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (sampleMenuRef.current && !sampleMenuRef.current.contains(event.target as Node)) {
        setSampleMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setSampleMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape, true);
    };
  }, [sampleMenuOpen]);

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
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="relative mx-auto flex h-full w-full max-w-[920px] flex-col overflow-hidden border border-outline bg-surface-subtle shadow-2xl focus:outline-none sm:rounded-md"
      >
        {/* Compact 56px Single-Row Header with 44px touch targets on Mobile; Full Header on >= sm */}
        <div
          data-testid="sample-preview-header"
          className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-outline bg-surface px-2 sm:h-auto sm:px-5 sm:py-3"
        >
          {/* Left: Close on mobile (moves to far right on desktop) + Sample Dropdown (mobile) / Title (desktop) */}
          <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau contoh"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-secondary transition-colors hover:bg-neutral hover:text-primary sm:order-3 sm:h-10 sm:w-10"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* Mobile Sample Switcher Dropdown (< sm) */}
            <div ref={sampleMenuRef} className="relative min-w-0 flex-1 sm:hidden">
              <button
                type="button"
                aria-expanded={sampleMenuOpen}
                aria-haspopup="menu"
                aria-label={`Pilih contoh CV, saat ini ${cleanTitle}`}
                onClick={() => setSampleMenuOpen((prev) => !prev)}
                className="inline-flex h-11 max-w-full items-center gap-1 rounded-sm px-1.5 text-left text-[13.5px] font-bold text-primary transition-colors hover:bg-neutral"
              >
                <span className="truncate">{cleanTitle}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden="true" />
              </button>

              {sampleMenuOpen ? (
                <div
                  role="menu"
                  aria-label="Daftar contoh CV"
                  className="absolute top-full left-0 z-50 mt-1.5 w-64 rounded-md border border-outline bg-surface p-1.5 shadow-xl"
                >
                  {SAMPLE_CV_DRAFTS.map((item) => {
                    const isActive = item.id === sample.id;
                    const label = item.draftTitle.replace(/^Contoh —\s*/, "");
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onSelectSample(item.id);
                          setSampleMenuOpen(false);
                        }}
                        className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-left text-[13px] ${
                          isActive
                            ? "bg-surface-subtle font-semibold text-primary"
                            : "text-secondary hover:bg-neutral hover:text-primary"
                        }`}
                      >
                        <span className="truncate">{label}</span>
                        {isActive ? (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-tertiary"
                            aria-hidden="true"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {/* Desktop Title (>= sm) */}
            <div className="hidden min-w-0 flex-1 sm:order-1 sm:block">
              <p className="text-[11px] font-semibold tracking-wider text-secondary uppercase">
                Pratinjau Contoh
              </p>
              <h2 className="truncate text-[15px] font-bold text-primary">{cleanTitle}</h2>
            </div>

            {/* Primary CTA: 44px touch target on mobile, full label on desktop */}
            <Button
              variant="primary"
              onClick={() => onUseAsNewDraft(sample.id)}
              className="min-h-[44px] shrink-0 px-3 text-[12.5px] sm:order-2 sm:min-h-[40px] sm:px-3.5 sm:text-[13px]"
            >
              <FilePlus2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span>
                Jadikan Draf <span className="hidden sm:inline">Baru</span>
              </span>
            </Button>
          </div>
        </div>

        {/* Desktop Quick Sample Switcher Strip (>= sm only) */}
        <div
          role="tablist"
          aria-label="Pilih contoh CV lain"
          className="hidden shrink-0 items-center gap-1.5 overflow-x-auto border-b border-outline/80 bg-neutral px-5 py-2 sm:flex"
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
        <div
          ref={stageRef}
          className="flex-1 overflow-auto px-3 pt-4 pb-20 sm:px-6 sm:pt-5 sm:pb-24"
        >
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

        {/* Modal-Scoped Floating Zoom Pill */}
        <ZoomControls
          mode={zoom.mode}
          fitZoom={zoom.fitZoom}
          zoomPercent={zoom.zoomPercent}
          canZoomIn={zoom.canZoomIn}
          canZoomOut={zoom.canZoomOut}
          positionClass="absolute right-4 bottom-4 z-30"
          testId="sample-zoom-percent-button"
          onZoomIn={zoom.zoomIn}
          onZoomOut={zoom.zoomOut}
          onSelectPreset={zoom.setManualZoom}
          onSelectFit={zoom.setFitMode}
        />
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
