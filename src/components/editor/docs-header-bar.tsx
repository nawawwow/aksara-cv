"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileDown,
  FileText,
  Gauge,
  LayoutList,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { AlertBanner, AtsBadge, Button } from "@/components/ui";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import {
  CV_SECTION_KEYS,
  getSectionLabels,
  isSectionVisible,
  type CvDocument,
  type CvLocale,
  type CvSectionKey,
} from "@/lib/cv-schema";
import { downloadDocxFile, triggerA4PdfPrint } from "@/lib/export-pdf";

type OpenMenu = "drafts" | "samples" | "sections" | null;

export interface DocsHeaderBarProps {
  drafts: CvDocument[];
  activeDraft: CvDocument;
  atsScore: number;
  pageCount: number;
  onSelectDraft: (id: string) => void;
  onCreateDraft: (sampleId?: string) => void;
  onDuplicateDraft: (id: string) => void;
  onDeleteDraft: (id: string) => void;
  onResetBlank: () => void;
  onUpdateActive: (patch: Partial<CvDocument>) => void;
  onToggleSection: (section: CvSectionKey) => void;
  onOpenAtsDrawer: () => void;
  onExportJson: () => string;
  onImportJson: (
    jsonString: string
  ) => { ok: true; draftId: string } | { ok: false; error: string };
}

/**
 * Google Docs-inspired 2-tier sticky header & document toolbar for the Pure Harvard inline CV editor.
 */
export function DocsHeaderBar({
  drafts,
  activeDraft,
  atsScore,
  pageCount,
  onSelectDraft,
  onCreateDraft,
  onDuplicateDraft,
  onDeleteDraft,
  onResetBlank,
  onUpdateActive,
  onToggleSection,
  onOpenAtsDrawer,
  onExportJson,
  onImportJson,
}: DocsHeaderBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: "error" | "info"; text: string } | null>(
    null
  );

  const labels = getSectionLabels(activeDraft.cvLocale);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (event: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu]);

  const handleDocxExport = async () => {
    setFeedback(null);
    if (activeDraft.fullName.trim().length < 2) {
      setFeedback({
        variant: "error",
        text: "Isi nama lengkap Anda pada bagian atas lembar CV terlebih dahulu sebelum mengunduh DOCX.",
      });
      return;
    }

    setExportingDocx(true);
    const result = await downloadDocxFile(activeDraft);
    setExportingDocx(false);

    if (!result.ok) {
      setFeedback({ variant: "error", text: result.error });
    } else {
      setFeedback({ variant: "info", text: "File DOCX Harvard berhasil diunduh tanpa watermark." });
    }
  };

  const handleJsonExport = () => {
    setOpenMenu(null);
    const json = onExportJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    try {
      const a = document.createElement("a");
      a.href = url;
      a.download = `${activeDraft.draftTitle.replace(/[^a-zA-Z0-9-_]+/g, "-") || "aksara-cv-harvard"}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setFeedback({ variant: "info", text: "Cadangan JSON draf CV berhasil diekspor." });
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleJsonImport = (event: ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    setOpenMenu(null);
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      const result = onImportJson(content);
      if (result.ok) {
        setFeedback({ variant: "info", text: "Draf JSON berhasil diimpor ke editor Harvard." });
      } else {
        setFeedback({ variant: "error", text: result.error });
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  const setLocale = (cvLocale: CvLocale) => onUpdateActive({ cvLocale });
  const scoreVariant = atsScore >= 80 ? "pass" : atsScore >= 60 ? "warn" : "error";

  const visibleCount = CV_SECTION_KEYS.filter((key) => isSectionVisible(activeDraft, key)).length;

  return (
    <header
      ref={toolbarRef}
      className="no-print sticky top-0 z-40 border-b border-outline bg-surface shadow-[0_1px_4px_rgba(17,24,39,0.04)]"
    >
      {/* Tier 1: Google Docs Document Header */}
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-3 py-2.5 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2 rounded-sm px-1 py-1 text-primary focus-visible:outline-2 focus-visible:outline-tertiary"
            aria-label="AksaraCV — Editor CV Harvard"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-primary text-on-primary">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="hidden text-base font-bold tracking-tight sm:inline">AksaraCV</span>
          </Link>

          <div className="min-w-0 flex-1">
            <input
              type="text"
              aria-label="Judul dokumen draf CV"
              value={activeDraft.draftTitle}
              onChange={(e) => onUpdateActive({ draftTitle: e.target.value || "CV Harvard" })}
              placeholder="Judul Dokumen CV"
              className="w-full max-w-[260px] truncate rounded-sm border border-transparent px-1.5 py-1 text-sm font-semibold text-primary hover:border-outline focus:border-tertiary focus:bg-neutral focus:outline-none sm:text-[15px]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => void handleDocxExport()}
            disabled={exportingDocx}
            className="min-h-[40px] px-3 text-[13px]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">
              {exportingDocx ? "Menyiapkan..." : "Unduh DOCX"}
            </span>
            <span className="sm:hidden">DOCX</span>
          </Button>
          <Button
            variant="primary"
            onClick={() => triggerA4PdfPrint(activeDraft)}
            className="min-h-[40px] px-3.5 text-[13px]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Unduh PDF</span>
          </Button>
        </div>
      </div>

      {/* Tier 2: Compact Google Docs Formatting & Tool Ribbon */}
      <div className="border-t border-outline/80 bg-neutral/90">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Drafts Menu */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "drafts"}
                aria-haspopup="menu"
                onClick={() => setOpenMenu(openMenu === "drafts" ? null : "drafts")}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-transparent px-2.5 text-[12.5px] font-semibold text-primary transition-colors hover:border-outline hover:bg-surface"
              >
                <span>Draf ({drafts.length})</span>
                <ChevronDown className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              </button>

              {openMenu === "drafts" ? (
                <div
                  role="menu"
                  aria-label="Kelola draf CV"
                  className="absolute top-full left-0 z-50 mt-1 w-72 rounded-md border border-outline bg-surface p-2 shadow-lg"
                >
                  <p className="px-2 py-1 text-[11px] font-semibold tracking-wider text-secondary uppercase">
                    Draf Tersimpan
                  </p>
                  <div className="max-h-48 space-y-0.5 overflow-y-auto">
                    {drafts.map((draft) => {
                      const isActive = draft.id === activeDraft.id;
                      return (
                        <button
                          key={draft.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onSelectDraft(draft.id);
                            setOpenMenu(null);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-sm px-2 py-2 text-left text-[13px] ${
                            isActive
                              ? "bg-surface-subtle font-semibold text-primary"
                              : "text-secondary hover:bg-neutral hover:text-primary"
                          }`}
                        >
                          <span className="truncate">
                            {draft.draftTitle || draft.fullName || "Draf Tanpa Judul"}
                          </span>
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

                  <div className="my-2 border-t border-outline" />

                  <div className="space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onCreateDraft();
                        setOpenMenu(null);
                      }}
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-[13px] font-medium text-primary hover:bg-neutral"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Draf Kosong Baru
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onDuplicateDraft(activeDraft.id);
                        setOpenMenu(null);
                      }}
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-[13px] font-medium text-primary hover:bg-neutral"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Duplikat Draf Aktif
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onResetBlank();
                        setOpenMenu(null);
                      }}
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-[13px] font-medium text-primary hover:bg-neutral"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Kosongkan Lembar Ini
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleJsonExport}
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-[13px] font-medium text-primary hover:bg-neutral"
                    >
                      <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                      Ekspor Cadangan JSON
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-[13px] font-medium text-primary hover:bg-neutral"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      Impor Draf JSON
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onDeleteDraft(activeDraft.id);
                        setOpenMenu(null);
                      }}
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-[13px] font-medium text-error hover:bg-error/5"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Hapus Draf Ini
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Load Sample Menu */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "samples"}
                aria-haspopup="menu"
                onClick={() => setOpenMenu(openMenu === "samples" ? null : "samples")}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-transparent px-2.5 text-[12.5px] font-semibold text-primary transition-colors hover:border-outline hover:bg-surface"
              >
                <Sparkles className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                <span>Muat Contoh</span>
                <ChevronDown className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              </button>

              {openMenu === "samples" ? (
                <div
                  role="menu"
                  aria-label="Muat contoh profil CV Harvard"
                  className="absolute top-full left-0 z-50 mt-1 w-72 rounded-md border border-outline bg-surface p-2 shadow-lg"
                >
                  <p className="px-2 py-1 text-[11px] font-semibold tracking-wider text-secondary uppercase">
                    Profil Contoh Harvard (Indonesia)
                  </p>
                  {SAMPLE_CV_DRAFTS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onCreateDraft(sample.id);
                        setOpenMenu(null);
                        setFeedback({
                          variant: "info",
                          text: `Contoh "${sample.draftTitle}" dimuat sebagai draf baru.`,
                        });
                      }}
                      className="flex w-full flex-col rounded-sm px-2 py-2 text-left hover:bg-neutral"
                    >
                      <span className="text-[13px] font-semibold text-primary">
                        {sample.draftTitle.replace(/^Contoh —\s*/, "")}
                      </span>
                      <span className="truncate text-[11.5px] text-secondary">
                        {sample.headline}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Toggle Sections Menu */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "sections"}
                aria-haspopup="menu"
                onClick={() => setOpenMenu(openMenu === "sections" ? null : "sections")}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-transparent px-2.5 text-[12.5px] font-semibold text-primary transition-colors hover:border-outline hover:bg-surface"
              >
                <LayoutList className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                <span>
                  Seksi ({visibleCount}/{CV_SECTION_KEYS.length})
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              </button>

              {openMenu === "sections" ? (
                <div
                  role="menu"
                  aria-label="Atur seksi CV Harvard"
                  className="absolute top-full left-0 z-50 mt-1 w-64 rounded-md border border-outline bg-surface p-2 shadow-lg"
                >
                  <p className="px-2 py-1 text-[11px] font-semibold tracking-wider text-secondary uppercase">
                    Tampilkan / Sembunyikan Seksi
                  </p>
                  <div className="space-y-0.5">
                    {CV_SECTION_KEYS.map((key) => {
                      const visible = isSectionVisible(activeDraft, key);
                      return (
                        <label
                          key={key}
                          className="flex cursor-pointer items-center justify-between rounded-sm px-2 py-1.5 text-[13px] text-primary hover:bg-neutral"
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
                </div>
              ) : null}
            </div>

            <span className="mx-1 hidden h-4 w-px bg-outline sm:inline-block" aria-hidden="true" />

            {/* Locale Segmented Switch */}
            <div
              role="group"
              aria-label="Bahasa Header CV"
              className="inline-flex rounded-sm border border-outline bg-surface p-0.5"
            >
              <button
                type="button"
                aria-pressed={activeDraft.cvLocale === "id"}
                onClick={() => setLocale("id")}
                className={`min-h-[30px] rounded-[3px] px-2.5 text-[12px] font-semibold transition-colors ${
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
                onClick={() => setLocale("en")}
                className={`min-h-[30px] rounded-[3px] px-2.5 text-[12px] font-semibold transition-colors ${
                  activeDraft.cvLocale === "en"
                    ? "bg-primary text-on-primary"
                    : "text-secondary hover:text-primary"
                }`}
              >
                EN
              </button>
            </div>
          </div>

          {/* Right side: Live A4 page count & interactive ATS Score trigger */}
          <div className="flex items-center gap-2">
            <span
              data-testid="a4-page-count-badge"
              className={`inline-flex rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium ${
                pageCount > 1
                  ? "border-warning/40 bg-warning/10 text-warning"
                  : "border-outline bg-surface text-secondary"
              }`}
            >
              {pageCount} Hal. A4
            </span>

            <button
              type="button"
              onClick={onOpenAtsDrawer}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-outline bg-surface px-3 py-1 text-[12px] font-semibold text-primary transition-colors hover:border-tertiary hover:bg-neutral"
            >
              <Gauge className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
              <span>Skor ATS</span>
              <AtsBadge variant={scoreVariant} className="px-1.5 py-0 text-[11px]">
                {atsScore}/100
              </AtsBadge>
            </button>
          </div>
        </div>
      </div>

      {/* Hidden JSON Import Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleJsonImport}
        className="hidden"
        aria-label="Pilih file cadangan JSON CV"
      />

      {feedback ? (
        <div className="mx-auto max-w-[1280px] px-3 py-2 sm:px-6">
          <AlertBanner variant={feedback.variant}>{feedback.text}</AlertBanner>
        </div>
      ) : null}
    </header>
  );
}
