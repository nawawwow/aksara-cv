"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileDown,
  FileText,
  Gauge,
  LayoutList,
  Menu,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { AtsBadge, Button } from "@/components/ui";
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
import { downloadDocxFile, triggerA4PdfPrint } from "@/lib/export-pdf";
import { ConfirmDialog } from "./confirm-dialog";
import { MobileNavDrawer } from "./mobile-nav-drawer";

type OpenMenu = "drafts" | "samples" | "sections" | "export" | null;
type PendingConfirmAction = "reset" | "delete" | null;

export interface DocsHeaderBarProps {
  drafts: CvDocument[];
  activeDraft: CvDocument;
  atsScore: number;
  pageCount: number;
  canUndo: boolean;
  canRedo: boolean;
  onSelectDraft: (id: string) => void;
  onCreateDraft: () => void;
  onPreviewSample: (sampleId: string) => void;
  onDuplicateDraft: (id: string) => void;
  onDeleteDraft: (id: string) => void;
  onResetBlank: () => void;
  onUpdateActive: (patch: Partial<CvDocument>) => void;
  onToggleSection: (section: CvSectionKey) => void;
  onMoveSection: (section: CvSectionKey, direction: "up" | "down") => void;
  onResetSectionOrder: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenAtsDrawer: () => void;
  onExportJson: () => string;
  onImportJson: (
    jsonString: string
  ) => { ok: true; draftId: string } | { ok: false; error: string };
  onError: (message: string) => void;
  onFocusFullName?: () => void;
}

/**
 * Google Docs-inspired 2-tier sticky header & document toolbar for the Pure Harvard inline CV editor.
 */
export function DocsHeaderBar({
  drafts,
  activeDraft,
  atsScore,
  pageCount,
  canUndo,
  canRedo,
  onSelectDraft,
  onCreateDraft,
  onPreviewSample,
  onDuplicateDraft,
  onDeleteDraft,
  onResetBlank,
  onUpdateActive,
  onToggleSection,
  onMoveSection,
  onResetSectionOrder,
  onUndo,
  onRedo,
  onOpenAtsDrawer,
  onExportJson,
  onImportJson,
  onError,
  onFocusFullName,
}: DocsHeaderBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction>(null);
  const [exportingDocx, setExportingDocx] = useState(false);

  const labels = getSectionLabels(activeDraft.cvLocale);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (event: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [openMenu]);

  const handleDocxExport = async () => {
    if (activeDraft.fullName.trim().length < 2) {
      onFocusFullName?.();
      onError("Isi nama lengkap Anda pada lembar CV terlebih dahulu sebelum mengunduh DOCX.");
      return;
    }

    setExportingDocx(true);
    const result = await downloadDocxFile(activeDraft);
    setExportingDocx(false);

    if (!result.ok) {
      onError(result.error);
    }
  };

  const handleJsonExport = () => {
    setOpenMenu(null);
    const json = onExportJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeDraft.draftTitle.replace(/[^a-zA-Z0-9-_]+/g, "-") || "aksara-cv-harvard"}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleJsonImport = (event: ChangeEvent<HTMLInputElement>) => {
    setOpenMenu(null);
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      const result = onImportJson(content);
      if (!result.ok) {
        onError(result.error);
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  const setLocale = (cvLocale: CvLocale) => onUpdateActive({ cvLocale });
  const scoreVariant = atsScore >= 80 ? "pass" : atsScore >= 60 ? "warn" : "error";

  const orderedSections = getOrderedSectionKeys(activeDraft);
  const isDefaultOrder = isDefaultSectionOrder(activeDraft);
  const visibleCount = CV_SECTION_KEYS.filter((key) => isSectionVisible(activeDraft, key)).length;

  return (
    <>
      <header
        ref={toolbarRef}
        className="no-print sticky top-0 z-40 border-b border-outline bg-surface shadow-[0_1px_4px_rgba(17,24,39,0.04)]"
      >
        {/* Tier 1: Compact 56px bar with 44px touch targets on mobile (< md), Google Docs header on desktop (>= md) */}
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-2 px-2 md:h-auto md:gap-3 md:px-6 md:py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 md:gap-3">
            {/* Mobile Hamburger Menu Trigger */}
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                setMobileMenuOpen(true);
              }}
              aria-label="Buka menu editor"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-outline bg-surface text-primary transition-colors hover:bg-neutral md:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* Desktop Brand Link */}
            <Link
              href="/"
              className="hidden shrink-0 items-center gap-2 rounded-sm px-1 py-1 text-primary focus-visible:outline-2 focus-visible:outline-tertiary md:inline-flex"
              aria-label="AksaraCV — Editor CV Harvard"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-primary text-on-primary">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-base font-bold tracking-tight">AksaraCV</span>
            </Link>

            <div className="min-w-0 flex-1">
              <input
                type="text"
                data-cv-editor-input="true"
                aria-label="Judul dokumen draf CV"
                value={activeDraft.draftTitle}
                onChange={(e) => onUpdateActive({ draftTitle: e.target.value })}
                onBlur={(e) => {
                  if (!e.target.value.trim()) {
                    onUpdateActive({ draftTitle: "CV Harvard" });
                  }
                }}
                placeholder="Judul Dokumen CV"
                className="min-h-[38px] w-full max-w-[260px] truncate rounded-sm border border-transparent px-1.5 py-1 text-sm font-semibold text-primary hover:border-outline focus:border-tertiary focus:bg-neutral focus:outline-none md:min-h-0 md:text-[15px]"
              />
            </div>
          </div>

          {/* Mobile Compact Quick Actions: ATS Pill + Unduh ▾ Dropdown (44px touch targets) */}
          <div className="flex shrink-0 items-center gap-1.5 md:hidden">
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onOpenAtsDrawer();
              }}
              aria-label={`Buka panel ATS, skor ${atsScore} dari 100`}
              className="inline-flex h-11 items-center gap-1 rounded-full border border-outline bg-surface px-2.5 text-[12px] font-semibold text-primary transition-colors hover:border-tertiary"
            >
              <Gauge className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
              <AtsBadge variant={scoreVariant} className="px-1.5 py-0 text-[11px]">
                {atsScore}
              </AtsBadge>
            </button>

            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "export"}
                aria-haspopup="menu"
                onClick={() => setOpenMenu(openMenu === "export" ? null : "export")}
                className="inline-flex h-11 items-center gap-1 rounded-sm bg-tertiary px-3 text-[12.5px] font-semibold text-on-tertiary transition-colors hover:bg-tertiary/90"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unduh</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-85" aria-hidden="true" />
              </button>

              {openMenu === "export" ? (
                <div
                  role="menu"
                  aria-label="Pilih format unduhan CV"
                  className="absolute top-full right-0 z-50 mt-1.5 w-44 rounded-md border border-outline bg-surface p-1.5 shadow-xl"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      triggerA4PdfPrint(activeDraft);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-[13px] font-medium text-primary hover:bg-neutral"
                  >
                    <Printer className="h-4 w-4 text-tertiary" aria-hidden="true" />
                    <span>Unduh PDF</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={exportingDocx}
                    onClick={() => {
                      setOpenMenu(null);
                      void handleDocxExport();
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-[13px] font-medium text-primary hover:bg-neutral disabled:opacity-50"
                  >
                    <Download className="h-4 w-4 text-secondary" aria-hidden="true" />
                    <span>{exportingDocx ? "Menyiapkan..." : "Unduh DOCX"}</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          {/* Desktop Export Actions */}
          <div className="hidden shrink-0 items-center gap-2 md:flex">
            <Button
              variant="secondary"
              onClick={() => void handleDocxExport()}
              disabled={exportingDocx}
              className="min-h-[40px] px-3 text-[13px]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{exportingDocx ? "Menyiapkan..." : "Unduh DOCX"}</span>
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

        {/* Tier 2: Compact Google Docs Formatting & Tool Ribbon (Desktop >= md only) */}
        <div className="hidden border-t border-outline/80 bg-neutral/90 md:block">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-6">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Undo / Redo History Buttons */}
              <div
                role="group"
                aria-label="Riwayat perubahan CV"
                className="inline-flex items-center gap-0.5"
              >
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  aria-label="Urungkan perubahan (Ctrl+Z)"
                  title="Urungkan (Ctrl+Z)"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-transparent text-primary transition-colors hover:border-outline hover:bg-surface disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-transparent disabled:hover:bg-transparent"
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onRedo}
                  disabled={!canRedo}
                  aria-label="Ulangi perubahan (Ctrl+Shift+Z)"
                  title="Ulangi (Ctrl+Shift+Z)"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-transparent text-primary transition-colors hover:border-outline hover:bg-surface disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-transparent disabled:hover:bg-transparent"
                >
                  <Redo2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <span className="mx-0.5 h-4 w-px bg-outline" aria-hidden="true" />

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
                          setOpenMenu(null);
                          setPendingConfirm("reset");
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
                          setOpenMenu(null);
                          setPendingConfirm("delete");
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
                          setOpenMenu(null);
                          onPreviewSample(sample.id);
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
                    className="absolute top-full left-0 z-50 mt-1 w-72 rounded-md border border-outline bg-surface p-2 shadow-lg"
                  >
                    <p className="px-2 py-1 text-[11px] font-semibold tracking-wider text-secondary uppercase">
                      Tampilkan &amp; Urutkan Seksi
                    </p>
                    <div className="space-y-0.5">
                      {orderedSections.map((key, idx) => {
                        const visible = isSectionVisible(activeDraft, key);
                        return (
                          <div
                            key={key}
                            className="flex items-center justify-between gap-2 rounded-sm px-2 py-1 text-[13px] text-primary hover:bg-neutral"
                          >
                            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-0.5">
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
                                title={`Naikkan ${labels[key]}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-secondary hover:bg-surface hover:text-primary disabled:cursor-not-allowed disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === orderedSections.length - 1}
                                onClick={() => onMoveSection(key, "down")}
                                aria-label={`Turunkan seksi ${labels[key]}`}
                                title={`Turunkan ${labels[key]}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-secondary hover:bg-surface hover:text-primary disabled:cursor-not-allowed disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {!isDefaultOrder ? (
                      <>
                        <div className="my-2 border-t border-outline" />
                        <button
                          type="button"
                          onClick={onResetSectionOrder}
                          className="flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-sm px-2 py-1.5 text-[12px] font-semibold text-tertiary hover:bg-tertiary/10"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reset Urutan Default</span>
                        </button>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <span
                className="mx-1 hidden h-4 w-px bg-outline sm:inline-block"
                aria-hidden="true"
              />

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
      </header>

      <MobileNavDrawer
        open={mobileMenuOpen}
        drafts={drafts}
        activeDraft={activeDraft}
        pageCount={pageCount}
        canUndo={canUndo}
        canRedo={canRedo}
        onClose={() => setMobileMenuOpen(false)}
        onSelectDraft={onSelectDraft}
        onCreateDraft={onCreateDraft}
        onPreviewSample={onPreviewSample}
        onDuplicateDraft={onDuplicateDraft}
        onDeleteDraft={() => setPendingConfirm("delete")}
        onResetBlank={() => setPendingConfirm("reset")}
        onLocaleChange={setLocale}
        onToggleSection={onToggleSection}
        onMoveSection={onMoveSection}
        onResetSectionOrder={onResetSectionOrder}
        onUndo={onUndo}
        onRedo={onRedo}
        onExportJson={handleJsonExport}
        onTriggerImportJson={() => fileInputRef.current?.click()}
      />

      <ConfirmDialog
        open={pendingConfirm !== null}
        title={pendingConfirm === "delete" ? "Hapus draf CV ini?" : "Kosongkan seluruh isi lembar?"}
        description={
          pendingConfirm === "delete"
            ? `Draf "${activeDraft.draftTitle || "CV Harvard"}" akan dihapus permanen dari penyimpanan browser ini.`
            : `Seluruh isian pada draf "${activeDraft.draftTitle || "CV Harvard"}" akan direset menjadi lembar kosong baru.`
        }
        confirmLabel={pendingConfirm === "delete" ? "Ya, Hapus Draf" : "Ya, Kosongkan"}
        variant="danger"
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          const action = pendingConfirm;
          setPendingConfirm(null);
          if (action === "delete") {
            onDeleteDraft(activeDraft.id);
          } else if (action === "reset") {
            onResetBlank();
          }
        }}
      />
    </>
  );
}
