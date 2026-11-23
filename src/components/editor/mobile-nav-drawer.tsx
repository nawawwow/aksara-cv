"use client";

import { useEffect } from "react";
import {
  Check,
  Copy,
  FileDown,
  FileText,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import {
  CV_SECTION_KEYS,
  getSectionLabels,
  isSectionVisible,
  type CvDocument,
  type CvLocale,
  type CvSectionKey,
} from "@/lib/cv-schema";

export interface MobileNavDrawerProps {
  open: boolean;
  drafts: CvDocument[];
  activeDraft: CvDocument;
  pageCount: number;
  onClose: () => void;
  onSelectDraft: (id: string) => void;
  onCreateDraft: () => void;
  onPreviewSample: (sampleId: string) => void;
  onDuplicateDraft: (id: string) => void;
  onDeleteDraft: (id: string) => void;
  onResetBlank: () => void;
  onLocaleChange: (locale: CvLocale) => void;
  onToggleSection: (section: CvSectionKey) => void;
  onExportJson: () => void;
  onTriggerImportJson: () => void;
}

/**
 * Slide-over left navigation drawer holding secondary editor controls on mobile (< md)
 * so the sticky top bar remains an ultra-slim single row (~52px).
 */
export function MobileNavDrawer({
  open,
  drafts,
  activeDraft,
  pageCount,
  onClose,
  onSelectDraft,
  onCreateDraft,
  onPreviewSample,
  onDuplicateDraft,
  onDeleteDraft,
  onResetBlank,
  onLocaleChange,
  onToggleSection,
  onExportJson,
  onTriggerImportJson,
}: MobileNavDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const labels = getSectionLabels(activeDraft.cvLocale);
  const visibleCount = CV_SECTION_KEYS.filter((key) => isSectionVisible(activeDraft, key)).length;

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
      <aside className="flex h-full w-[86vw] max-w-[320px] flex-col border-r border-outline bg-surface shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-outline px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-primary text-on-primary">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-tight text-primary">AksaraCV</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu editor"
            className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-secondary hover:bg-neutral hover:text-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Menu Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
          {/* Page Count + Locale */}
          <div className="flex items-center justify-between gap-2 rounded-md border border-outline bg-neutral p-2.5">
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                pageCount > 1
                  ? "border-warning/40 bg-warning/10 text-warning"
                  : "border-outline bg-surface text-secondary"
              }`}
            >
              {pageCount} Hal. A4
            </span>

            <div
              role="group"
              aria-label="Bahasa Header CV Mobile"
              className="inline-flex rounded-sm border border-outline bg-surface p-0.5"
            >
              <button
                type="button"
                aria-pressed={activeDraft.cvLocale === "id"}
                onClick={() => onLocaleChange("id")}
                className={`min-h-[30px] rounded-[3px] px-3 text-[12px] font-semibold transition-colors ${
                  activeDraft.cvLocale === "id"
                    ? "bg-primary text-on-primary"
                    : "text-secondary hover:text-primary"
                }`}
              >
                ID
              </button>
              <button
                type="button"
                aria-pressed={activeDraft.cvLocale === "en"}
                onClick={() => onLocaleChange("en")}
                className={`min-h-[30px] rounded-[3px] px-3 text-[12px] font-semibold transition-colors ${
                  activeDraft.cvLocale === "en"
                    ? "bg-primary text-on-primary"
                    : "text-secondary hover:text-primary"
                }`}
              >
                EN
              </button>
            </div>
          </div>

          {/* Drafts Section */}
          <section aria-label="Kelola draf CV mobile">
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-secondary uppercase">
              Draf Tersimpan ({drafts.length})
            </p>
            <div className="max-h-36 space-y-1 overflow-y-auto">
              {drafts.map((draft) => {
                const isActive = draft.id === activeDraft.id;
                return (
                  <button
                    key={draft.id}
                    type="button"
                    onClick={() => {
                      onSelectDraft(draft.id);
                      onClose();
                    }}
                    className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-left text-[13px] ${
                      isActive
                        ? "bg-surface-subtle font-semibold text-primary"
                        : "text-secondary hover:bg-neutral hover:text-primary"
                    }`}
                  >
                    <span className="truncate">
                      {draft.draftTitle || draft.fullName || "Draf Tanpa Judul"}
                    </span>
                    {isActive ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-tertiary" aria-hidden="true" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onCreateDraft();
                  onClose();
                }}
                className="flex min-h-[38px] items-center gap-1.5 rounded-sm border border-outline bg-surface px-2.5 text-[12px] font-medium text-primary hover:bg-neutral"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Draf Baru</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDuplicateDraft(activeDraft.id);
                  onClose();
                }}
                className="flex min-h-[38px] items-center gap-1.5 rounded-sm border border-outline bg-surface px-2.5 text-[12px] font-medium text-primary hover:bg-neutral"
              >
                <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Duplikat</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportJson();
                  onClose();
                }}
                className="flex min-h-[38px] items-center gap-1.5 rounded-sm border border-outline bg-surface px-2.5 text-[12px] font-medium text-primary hover:bg-neutral"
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
                className="flex min-h-[38px] items-center gap-1.5 rounded-sm border border-outline bg-surface px-2.5 text-[12px] font-medium text-primary hover:bg-neutral"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Impor JSON</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetBlank();
                  onClose();
                }}
                className="flex min-h-[38px] items-center gap-1.5 rounded-sm border border-outline bg-surface px-2.5 text-[12px] font-medium text-primary hover:bg-neutral"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Kosongkan</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteDraft(activeDraft.id);
                  onClose();
                }}
                className="flex min-h-[38px] items-center gap-1.5 rounded-sm border border-error/30 bg-surface px-2.5 text-[12px] font-medium text-error hover:bg-error/5"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Hapus Draf</span>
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

          {/* Sections Visibility Toggle */}
          <section aria-label="Atur seksi CV mobile">
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-secondary uppercase">
              Atur Seksi ({visibleCount}/{CV_SECTION_KEYS.length})
            </p>
            <div className="space-y-0.5 rounded-md border border-outline bg-neutral/50 p-1.5">
              {CV_SECTION_KEYS.map((key) => {
                const visible = isSectionVisible(activeDraft, key);
                return (
                  <label
                    key={key}
                    className="flex min-h-[38px] cursor-pointer items-center justify-between rounded-sm px-2.5 py-1 text-[13px] text-primary hover:bg-surface"
                  >
                    <span>{labels[key]}</span>
                    <input
                      type="checkbox"
                      checked={visible}
                      onChange={() => onToggleSection(key)}
                      className="h-4 w-4 accent-tertiary"
                    />
                  </label>
                );
              })}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
