"use client";

import { useRef } from "react";
import {
  ArrowDown,
  ArrowUp,
  FileDown,
  FileUp,
  Languages,
  Maximize2,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  Sparkles,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { AksaraLogo } from "@/components/ui";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import {
  CV_SECTION_KEYS,
  getOrderedSectionKeys,
  getSectionLabels,
  isDefaultSectionOrder,
  isSectionVisible,
  type CvDocument,
  type CvLocale,
  type CvSectionKey,
} from "@/lib/cv-schema";
import { formatPageBudgetTitle, type A4PageBudget } from "./use-a4-pagination";
import type { ZoomMode } from "./use-canvas-zoom";
import { useDialogA11y } from "./use-dialog-a11y";

export interface EditorZoomControlState {
  mode: ZoomMode;
  fitZoom: number;
  zoomPercent: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onSelectPreset: (zoom: number) => void;
  onSelectFit: () => void;
}

export interface MobileNavDrawerProps {
  open: boolean;
  document: CvDocument;
  pageCount: number;
  pageBudget?: A4PageBudget;
  canUndo: boolean;
  canRedo: boolean;
  zoom: EditorZoomControlState;
  onClose: () => void;
  onPreviewSample: (sampleId: string) => void;
  onResetBlank: () => void;
  onLocaleChange: (locale: CvLocale) => void;
  onToggleSection: (section: CvSectionKey) => void;
  onMoveSection: (section: CvSectionKey, direction: "up" | "down") => void;
  onResetSectionOrder: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onRequestExportJson: () => void;
  onTriggerImportJson: () => void;
  onOpenImportCvModal: () => void;
  onOpenTranslateModal: () => void;
}

/**
 * Slide-over left navigation drawer holding secondary editor controls on mobile (< md)
 * so the sticky top bar remains an ultra-slim single row (56px).
 */
export function MobileNavDrawer({
  open,
  document,
  pageCount,
  pageBudget,
  canUndo,
  canRedo,
  zoom,
  onClose,
  onPreviewSample,
  onResetBlank,
  onLocaleChange,
  onToggleSection,
  onMoveSection,
  onResetSectionOrder,
  onUndo,
  onRedo,
  onRequestExportJson,
  onTriggerImportJson,
  onOpenImportCvModal,
  onOpenTranslateModal,
}: MobileNavDrawerProps) {
  const panelRef = useRef<HTMLElement>(null);

  useDialogA11y({
    open,
    containerRef: panelRef,
    onClose,
  });

  if (!open) return null;

  const labels = getSectionLabels(document.cvLocale);
  const orderedSections = getOrderedSectionKeys(document);
  const isDefaultOrder = isDefaultSectionOrder(document);
  const visibleCount = CV_SECTION_KEYS.filter((key) => isSectionVisible(document, key)).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu editor mobile"
      className="no-print fixed inset-0 z-50 flex justify-start bg-primary/35 backdrop-blur-[1px] md:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        ref={panelRef}
        tabIndex={-1}
        className="flex h-full w-[86vw] max-w-[320px] flex-col border-r border-outline bg-surface shadow-2xl focus:outline-none"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-outline px-4 py-3">
          <AksaraLogo size="sm" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu editor"
            className="inline-flex h-11 w-11 items-center justify-center rounded-sm text-secondary hover:bg-neutral hover:text-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Menu Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
          {/* Page Count + Locale */}
          <div className="flex items-center justify-between gap-2 rounded-md border border-outline bg-neutral px-2 py-2">
            {(() => {
              const isTightPage =
                pageCount === 1 &&
                pageBudget !== undefined &&
                pageBudget.fillPercent >= 80 &&
                pageBudget.approxLinesRemaining <= 5;
              const isWarningCapsule = pageCount > 1 || isTightPage;
              const badgeTitle = pageBudget
                ? formatPageBudgetTitle(pageBudget)
                : `${pageCount} Hal. A4`;
              return (
                <span
                  data-testid="mobile-a4-page-capsule"
                  title={badgeTitle}
                  aria-label={badgeTitle}
                  className={`inline-flex min-w-0 items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[10.5px] font-medium whitespace-nowrap ${
                    isWarningCapsule
                      ? "border-warning/40 bg-warning/10 text-warning"
                      : "border-outline bg-surface text-secondary"
                  }`}
                >
                  <span>{pageCount} Hal. A4</span>
                  {pageBudget && pageBudget.fillPercent > 0 ? (
                    <>
                      <span
                        aria-hidden="true"
                        className={`h-3 w-px shrink-0 ${
                          isWarningCapsule ? "bg-warning/35" : "bg-outline"
                        }`}
                      />
                      <span
                        className={`tabular-metric ${isTightPage ? "font-semibold text-warning" : ""}`}
                      >
                        {pageBudget.approxLinesRemaining <= 0
                          ? "Penuh"
                          : `Sisa ~${pageBudget.approxLinesRemaining} brs`}
                      </span>
                    </>
                  ) : null}
                </span>
              );
            })()}

            <div
              role="group"
              aria-label="Bahasa Header CV Mobile"
              className="inline-flex rounded-sm border border-outline bg-surface p-0.5"
            >
              <button
                type="button"
                aria-pressed={document.cvLocale === "en"}
                onClick={() => {
                  if (document.cvLocale !== "en") {
                    onClose();
                    onLocaleChange("en");
                  }
                }}
                className={`min-h-[44px] min-w-[44px] rounded-[3px] px-3 text-[12px] font-semibold transition-colors ${
                  document.cvLocale === "en"
                    ? "bg-primary text-on-primary"
                    : "text-secondary hover:text-primary"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                aria-pressed={document.cvLocale === "id"}
                onClick={() => {
                  if (document.cvLocale !== "id") {
                    onClose();
                    onLocaleChange("id");
                  }
                }}
                className={`min-h-[44px] min-w-[44px] rounded-[3px] px-3 text-[12px] font-semibold transition-colors ${
                  document.cvLocale === "id"
                    ? "bg-primary text-on-primary"
                    : "text-secondary hover:text-primary"
                }`}
              >
                ID
              </button>
            </div>
          </div>

          {/* Undo / Redo History Controls */}
          <div
            role="group"
            aria-label="Riwayat perubahan CV mobile"
            className="grid grid-cols-2 gap-1.5"
          >
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Urungkan perubahan"
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-outline bg-surface px-2.5 text-[12.5px] font-semibold text-primary hover:bg-neutral disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Undo2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Urungkan</span>
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Ulangi perubahan"
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-outline bg-surface px-2.5 text-[12.5px] font-semibold text-primary hover:bg-neutral disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Redo2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Ulangi</span>
            </button>
          </div>

          {/* Mobile A4 Canvas Zoom Controls */}
          <section aria-label="Zoom lembar A4 mobile">
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-secondary uppercase">
              Zoom Lembar A4
            </p>
            <div
              role="group"
              aria-label="Kontrol zoom lembar A4 mobile"
              className="flex items-center gap-1.5"
            >
              <button
                type="button"
                onClick={zoom.onZoomOut}
                disabled={!zoom.canZoomOut}
                aria-label="Perkecil zoom"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-outline bg-surface text-primary hover:bg-neutral disabled:opacity-35"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span
                data-testid="mobile-zoom-percent-label"
                className="tabular-metric flex h-11 flex-1 items-center justify-center rounded-sm border border-outline bg-neutral font-mono text-[12.5px] font-semibold text-primary"
              >
                {zoom.zoomPercent}%
              </span>
              <button
                type="button"
                onClick={zoom.onZoomIn}
                disabled={!zoom.canZoomIn}
                aria-label="Perbesar zoom"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-outline bg-surface text-primary hover:bg-neutral disabled:opacity-35"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={zoom.onSelectFit}
                aria-pressed={zoom.mode === "fit"}
                aria-label="Pas Layar"
                className={`inline-flex h-11 shrink-0 items-center gap-1 rounded-sm border px-3 text-[12px] font-semibold transition-colors ${
                  zoom.mode === "fit"
                    ? "border-tertiary/40 bg-tertiary/10 text-tertiary"
                    : "border-outline bg-surface text-primary hover:bg-neutral"
                }`}
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pas</span>
              </button>
            </div>
          </section>

          {/* File Actions Section */}
          <section aria-label="Menu file CV mobile">
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-secondary uppercase">
              File
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenImportCvModal();
                }}
                className="col-span-2 flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-tertiary/30 bg-tertiary/10 px-2.5 text-[12.5px] font-semibold text-tertiary hover:bg-tertiary/15"
              >
                <FileUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Impor CV (PDF / DOCX)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTranslateModal();
                }}
                className="col-span-2 flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-outline bg-surface px-2.5 text-[12.5px] font-semibold text-primary hover:bg-neutral"
              >
                <Languages className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
                <span>Terjemahkan CV (EN ↔ ID)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestExportJson();
                }}
                className="flex min-h-[44px] items-center gap-1.5 rounded-sm border border-outline bg-surface px-2.5 text-[12.5px] font-medium text-primary hover:bg-neutral"
              >
                <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Ekspor JSON</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTriggerImportJson();
                }}
                className="flex min-h-[44px] items-center gap-1.5 rounded-sm border border-outline bg-surface px-2.5 text-[12.5px] font-medium text-primary hover:bg-neutral"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Impor JSON</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onResetBlank();
                }}
                className="col-span-2 flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-error/30 bg-surface px-2.5 text-[12.5px] font-medium text-error hover:bg-error/5"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Kosongkan Lembar</span>
              </button>
            </div>
          </section>

          {/* Sample CVs Section */}
          <section aria-label="Pratinjau contoh profil CV mobile">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-secondary uppercase">
              <Sparkles className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
              <span>Muat Contoh</span>
            </p>
            <div className="space-y-1.5">
              {SAMPLE_CV_DRAFTS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onPreviewSample(sample.id);
                  }}
                  className="flex w-full flex-col rounded-sm border border-outline bg-neutral/60 px-3 py-2 text-left hover:bg-neutral"
                >
                  <span className="text-[13px] font-semibold text-primary">
                    {sample.draftTitle.replace(/^Contoh —\s*/, "")}
                  </span>
                  <span className="truncate text-[11.5px] text-secondary">{sample.headline}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Sections Visibility & Ordering */}
          <section aria-label="Atur seksi CV mobile">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold tracking-wider text-secondary uppercase">
                Atur &amp; Urutkan Seksi ({visibleCount}/{CV_SECTION_KEYS.length})
              </p>
            </div>
            <div className="space-y-0.5 rounded-md border border-outline bg-neutral/50 p-1.5">
              {orderedSections.map((key, idx) => {
                const visible = isSectionVisible(document, key);
                return (
                  <div
                    key={key}
                    className="flex min-h-[44px] items-center justify-between gap-1.5 rounded-sm px-2 py-1 text-[13px] text-primary hover:bg-surface"
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-1">
                      <input
                        type="checkbox"
                        checked={visible}
                        onChange={() => onToggleSection(key)}
                        className="h-4 w-4 shrink-0 accent-tertiary"
                      />
                      <span className="truncate">{labels[key]}</span>
                    </label>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveSection(key, "up")}
                        aria-label={`Naikkan seksi ${labels[key]}`}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-sm text-secondary hover:bg-neutral hover:text-primary disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedSections.length - 1}
                        onClick={() => onMoveSection(key, "down")}
                        aria-label={`Turunkan seksi ${labels[key]}`}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-sm text-secondary hover:bg-neutral hover:text-primary disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {!isDefaultOrder ? (
              <button
                type="button"
                onClick={onResetSectionOrder}
                className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-sm border border-outline bg-surface px-3 text-[12.5px] font-semibold text-tertiary hover:bg-tertiary/10"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Urutan Default</span>
              </button>
            ) : null}
          </section>
        </div>
      </aside>
    </div>
  );
}
