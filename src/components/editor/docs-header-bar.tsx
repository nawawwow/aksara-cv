"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileDown,
  FileUp,
  FolderOpen,
  Gauge,
  Languages,
  LayoutList,
  Maximize2,
  Menu,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  Sparkles,
  Undo2,
  Upload,
} from "lucide-react";
import { AksaraLogo, AtsBadge, Button } from "@/components/ui";
import { getAtsScoreVariant } from "@/lib/ats-scorer";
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
import {
  downloadDocxFile,
  downloadJsonFile,
  downloadPdfFile,
  getDefaultExportFilename,
  type ExportFileFormat,
} from "@/lib/export-pdf";
import { ExportFilenameDialog } from "./export-filename-dialog";
import { MobileNavDrawer, type EditorZoomControlState } from "./mobile-nav-drawer";
import { formatPageBudgetTitle, type A4PageBudget } from "./use-a4-pagination";
import { ZOOM_PRESETS } from "./use-canvas-zoom";

type OpenMenu = "file" | "samples" | "sections" | "zoom" | "export" | null;

const HEADER_MINIMIZED_STORAGE_KEY = "aksara-cv:header-minimized";
const headerMinimizedListeners = new Set<() => void>();
let memoryHeaderMinimized = false;

function readHeaderMinimizedSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(HEADER_MINIMIZED_STORAGE_KEY);
    if (raw === "1") return true;
    if (raw === "0") return false;
    return false;
  } catch {
    return memoryHeaderMinimized;
  }
}

function subscribeHeaderMinimized(listener: () => void): () => void {
  headerMinimizedListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      headerMinimizedListeners.delete(listener);
    };
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key === HEADER_MINIMIZED_STORAGE_KEY || event.key === null) {
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    headerMinimizedListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function writeHeaderMinimized(nextValue: boolean): void {
  memoryHeaderMinimized = nextValue;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(HEADER_MINIMIZED_STORAGE_KEY, nextValue ? "1" : "0");
    } catch {
      // Ignore storage write errors in restricted browsing modes; in-memory fallback stays active.
    }
  }
  for (const listener of headerMinimizedListeners) {
    listener();
  }
}

export interface DocsHeaderBarProps {
  document: CvDocument;
  atsScore: number;
  pageCount: number;
  pageBudget?: A4PageBudget;
  canUndo: boolean;
  canRedo: boolean;
  zoom: EditorZoomControlState;
  onPreviewSample: (sampleId: string) => void;
  onRequestResetBlank: () => void;
  onRequestLocaleSwitch: (locale: CvLocale) => void;
  onToggleSection: (section: CvSectionKey) => void;
  onMoveSection: (section: CvSectionKey, direction: "up" | "down") => void;
  onResetSectionOrder: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenAtsDrawer: () => void;
  onExportJson: () => string;
  onImportJsonContent: (jsonString: string) => void;
  onOpenImportCvModal: () => void;
  onOpenTranslateModal: () => void;
  onError: (message: string) => void;
  onFocusFullName?: () => void;
}

/**
 * Google Docs-inspired 2-tier sticky header & single-document toolbar for the Pure Harvard inline CV editor.
 */
export function DocsHeaderBar({
  document: cvDoc,
  atsScore,
  pageCount,
  pageBudget,
  canUndo,
  canRedo,
  zoom,
  onPreviewSample,
  onRequestResetBlank,
  onRequestLocaleSwitch,
  onToggleSection,
  onMoveSection,
  onResetSectionOrder,
  onUndo,
  onRedo,
  onOpenAtsDrawer,
  onExportJson,
  onImportJsonContent,
  onOpenImportCvModal,
  onOpenTranslateModal,
  onError,
  onFocusFullName,
}: DocsHeaderBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exportDialogFormat, setExportDialogFormat] = useState<ExportFileFormat | null>(null);
  const [exportingFormat, setExportingFormat] = useState<"pdf" | "docx" | null>(null);
  const isHeaderMinimized = useSyncExternalStore(
    subscribeHeaderMinimized,
    readHeaderMinimizedSnapshot,
    () => false
  );

  const toggleHeaderMinimized = () => {
    setOpenMenu(null);
    writeHeaderMinimized(!isHeaderMinimized);
  };

  // Google Docs-style keyboard shortcut (Ctrl/Cmd+Shift+F) to minimize/restore Tier 1 header on desktop
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || !event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() !== "f") return;
      if (window.innerWidth < 768) return;

      // Never intercept shortcut when any modal, drawer, or confirmation dialog is active
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        return;
      }

      event.preventDefault();
      setOpenMenu(null);
      writeHeaderMinimized(!readHeaderMinimizedSnapshot());
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const exportingPdf = exportingFormat === "pdf";
  const exportingDocx = exportingFormat === "docx";
  const isExportSubmitting = exportingFormat !== null;

  const labels = getSectionLabels(cvDoc.cvLocale);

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

  const openExportDialog = (format: ExportFileFormat) => {
    setOpenMenu(null);

    if ((format === "docx" || format === "pdf") && cvDoc.fullName.trim().length < 2) {
      onFocusFullName?.();
      onError(
        `Isi nama lengkap Anda pada lembar CV terlebih dahulu sebelum mengunduh ${format.toUpperCase()}.`
      );
      return;
    }

    setExportDialogFormat(format);
  };

  const handleConfirmExport = async (customFilename: string) => {
    if (!exportDialogFormat) return;
    const activeFormat = exportDialogFormat;

    if (activeFormat === "json") {
      downloadJsonFile(onExportJson(), customFilename, cvDoc.fullName);
      setExportDialogFormat(null);
      return;
    }

    setExportingFormat(activeFormat);
    const result =
      activeFormat === "pdf"
        ? await downloadPdfFile(cvDoc, customFilename)
        : await downloadDocxFile(cvDoc, customFilename);
    setExportingFormat(null);
    setExportDialogFormat(null);

    if (!result.ok) {
      onError(result.error);
    }
  };

  const handleJsonImport = (event: ChangeEvent<HTMLInputElement>) => {
    setOpenMenu(null);
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";

    if (typeof file.text === "function") {
      void file
        .text()
        .then((content) => onImportJsonContent(content))
        .catch(() => onError("Gagal membaca file JSON. Coba pilih file lain."));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      onImportJsonContent(content);
    };
    reader.onerror = () => {
      onError("Gagal membaca file JSON. Coba pilih file lain.");
    };
    reader.readAsText(file);
  };

  const setLocale = (cvLocale: CvLocale) => {
    if (cvLocale !== cvDoc.cvLocale) {
      onRequestLocaleSwitch(cvLocale);
    }
  };
  const scoreVariant = getAtsScoreVariant(atsScore);

  const orderedSections = getOrderedSectionKeys(cvDoc);
  const isDefaultOrder = isDefaultSectionOrder(cvDoc);
  const visibleCount = CV_SECTION_KEYS.filter((key) => isSectionVisible(cvDoc, key)).length;
  const defaultExportFilename = exportDialogFormat
    ? getDefaultExportFilename(cvDoc.fullName, exportDialogFormat)
    : "";

  return (
    <>
      <header
        ref={toolbarRef}
        data-header-minimized={isHeaderMinimized ? "true" : "false"}
        className="no-print sticky top-0 z-40 border-b border-outline bg-surface shadow-[0_1px_4px_rgba(17,24,39,0.04)]"
      >
        {/* Tier 1: Compact 56px bar with 44px touch targets on mobile (< md), collapsible Google Docs brand header on desktop (>= md) */}
        <div
          id="aksara-header-tier-1"
          data-collapsed={isHeaderMinimized ? "true" : "false"}
          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
            isHeaderMinimized
              ? "grid-rows-[1fr] md:pointer-events-none md:invisible md:grid-rows-[0fr] md:opacity-0"
              : "grid-rows-[1fr] opacity-100"
          }`}
        >
          <div className={isHeaderMinimized ? "min-h-0 md:overflow-hidden" : "min-h-0"}>
            <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-1.5 px-1.5 sm:gap-2 sm:px-2 md:h-auto md:gap-3 md:px-6 md:py-2.5">
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2 md:gap-3">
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

                {/* Brand Link (visible on both mobile & desktop) */}
                <Link
                  href="/"
                  className="inline-flex min-h-[44px] shrink-0 items-center rounded-sm px-0.5 py-1 text-primary focus-visible:outline-2 focus-visible:outline-tertiary sm:px-1"
                  aria-label="AksaraCV — Editor CV Harvard"
                >
                  <AksaraLogo size="responsive" />
                </Link>
              </div>

              {/* Mobile Compact Quick Actions: ATS Pill + Unduh ▾ Dropdown (44px touch targets) */}
              <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 md:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenAtsDrawer();
                  }}
                  aria-label={`Buka panel ATS, skor ${atsScore} dari 100`}
                  className="inline-flex h-11 items-center gap-1 rounded-full border border-outline bg-surface px-2 text-[12px] font-semibold text-primary transition-colors hover:border-tertiary sm:px-2.5"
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
                    className="inline-flex h-11 items-center gap-1 rounded-sm bg-tertiary px-2.5 text-[12px] font-semibold text-on-tertiary transition-colors hover:bg-tertiary/90 sm:px-3 sm:text-[12.5px]"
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
                        disabled={isExportSubmitting}
                        onClick={() => openExportDialog("pdf")}
                        className="flex min-h-[38px] w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-[13px] font-medium text-primary hover:bg-neutral disabled:opacity-50"
                      >
                        <FileDown className="h-4 w-4 text-tertiary" aria-hidden="true" />
                        <span>{exportingPdf ? "Menyiapkan..." : "Unduh PDF"}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={isExportSubmitting}
                        onClick={() => openExportDialog("docx")}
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
                  onClick={() => openExportDialog("docx")}
                  disabled={isExportSubmitting}
                  className="min-h-[40px] px-3 text-[13px]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{exportingDocx ? "Menyiapkan..." : "Unduh DOCX"}</span>
                </Button>
                <Button
                  variant="primary"
                  onClick={() => openExportDialog("pdf")}
                  disabled={isExportSubmitting}
                  className="min-h-[40px] px-3.5 text-[13px]"
                >
                  <FileDown className="h-4 w-4" aria-hidden="true" />
                  <span>{exportingPdf ? "Menyiapkan..." : "Unduh PDF"}</span>
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Tier 2: Compact Google Docs Formatting & Tool Ribbon (Desktop >= md only) */}
        <div
          className={`hidden bg-neutral/90 md:block ${
            isHeaderMinimized ? "border-t-0" : "border-t border-outline/80"
          }`}
        >
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-1.5 px-3 py-1.5 lg:px-4 xl:gap-2 xl:px-6">
            <div className="flex flex-wrap items-center gap-1 xl:gap-1.5">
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
                  className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-transparent text-primary transition-colors hover:border-outline hover:bg-surface disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-transparent disabled:hover:bg-transparent xl:h-9 xl:w-9"
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onRedo}
                  disabled={!canRedo}
                  aria-label="Ulangi perubahan (Ctrl+Shift+Z)"
                  title="Ulangi (Ctrl+Shift+Z)"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-transparent text-primary transition-colors hover:border-outline hover:bg-surface disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-transparent disabled:hover:bg-transparent xl:h-9 xl:w-9"
                >
                  <Redo2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <span
                className="mx-0.5 hidden h-4 w-px bg-outline xl:inline-block"
                aria-hidden="true"
              />

              {/* Google Docs-style Compact Zoom Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  data-testid="zoom-percent-button"
                  aria-expanded={openMenu === "zoom"}
                  aria-haspopup="menu"
                  aria-label={`Tingkat zoom saat ini ${zoom.zoomPercent}%`}
                  title="Zoom lembar A4 (Ctrl +, Ctrl -, Ctrl 0)"
                  onClick={() => setOpenMenu(openMenu === "zoom" ? null : "zoom")}
                  className="tabular-metric inline-flex min-h-[36px] min-w-[60px] items-center justify-center gap-1 rounded-sm border border-transparent px-1.5 font-mono text-[12px] font-semibold text-primary transition-colors hover:border-outline hover:bg-surface xl:min-w-[68px] xl:px-2"
                >
                  <span>{zoom.zoomPercent}%</span>
                  <ChevronDown className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                </button>

                {openMenu === "zoom" ? (
                  <div
                    role="menu"
                    aria-label="Pilih tingkat zoom"
                    className="absolute top-full left-0 z-50 mt-1 w-48 rounded-md border border-outline bg-surface p-1.5 shadow-lg"
                  >
                    <div className="mb-1 flex items-center justify-between gap-1 rounded-sm border border-outline bg-neutral/70 p-0.5">
                      <button
                        type="button"
                        onClick={zoom.onZoomOut}
                        disabled={!zoom.canZoomOut}
                        aria-label="Perkecil zoom"
                        title="Perkecil (Ctrl -)"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-primary transition-colors hover:bg-surface disabled:opacity-35"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="tabular-metric font-mono text-[12px] font-semibold text-primary">
                        {zoom.zoomPercent}%
                      </span>
                      <button
                        type="button"
                        onClick={zoom.onZoomIn}
                        disabled={!zoom.canZoomIn}
                        aria-label="Perbesar zoom"
                        title="Perbesar (Ctrl +)"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-primary transition-colors hover:bg-surface disabled:opacity-35"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        zoom.onSelectFit();
                        setOpenMenu(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 text-left text-[12.5px] ${
                        zoom.mode === "fit"
                          ? "bg-surface-subtle font-semibold text-primary"
                          : "text-secondary hover:bg-neutral hover:text-primary"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Maximize2 className="h-3 w-3" aria-hidden="true" />
                        <span>Pas Layar ({Math.round(zoom.fitZoom * 100)}%)</span>
                      </span>
                      {zoom.mode === "fit" ? (
                        <Check className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                      ) : null}
                    </button>

                    <div className="my-1 border-t border-outline" />

                    {ZOOM_PRESETS.map((preset) => {
                      const pct = Math.round(preset * 100);
                      const isSelected = zoom.mode === "manual" && zoom.zoomPercent === pct;
                      return (
                        <button
                          key={pct}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            zoom.onSelectPreset(preset);
                            setOpenMenu(null);
                          }}
                          className={`flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 text-left font-mono text-[12.5px] ${
                            isSelected
                              ? "bg-surface-subtle font-semibold text-primary"
                              : "text-secondary hover:bg-neutral hover:text-primary"
                          }`}
                        >
                          <span>{pct}%</span>
                          {isSelected ? (
                            <Check className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              <span
                className="mx-0.5 hidden h-4 w-px bg-outline xl:inline-block"
                aria-hidden="true"
              />

              {/* Compact File Menu (JSON Backup & Reset) */}
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={openMenu === "file"}
                  aria-haspopup="menu"
                  onClick={() => setOpenMenu(openMenu === "file" ? null : "file")}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-sm border border-transparent px-2 text-[12.5px] font-semibold text-primary transition-colors hover:border-outline hover:bg-surface xl:gap-1.5 xl:px-2.5"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                  <span>File</span>
                  <ChevronDown className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                </button>

                {openMenu === "file" ? (
                  <div
                    role="menu"
                    aria-label="Menu file CV"
                    className="absolute top-full left-0 z-50 mt-1 w-60 rounded-md border border-outline bg-surface p-1.5 shadow-lg"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      disabled={isExportSubmitting}
                      onClick={() => openExportDialog("pdf")}
                      className="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-[13px] font-medium text-primary hover:bg-neutral disabled:opacity-50"
                    >
                      <FileDown className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                      <span>{exportingPdf ? "Menyiapkan PDF..." : "Unduh PDF"}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={isExportSubmitting}
                      onClick={() => openExportDialog("docx")}
                      className="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-[13px] font-medium text-primary hover:bg-neutral disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                      <span>{exportingDocx ? "Menyiapkan DOCX..." : "Unduh DOCX"}</span>
                    </button>
                    <div className="my-1.5 border-t border-outline" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenImportCvModal();
                      }}
                      className="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-[13px] font-medium text-primary hover:bg-neutral"
                    >
                      <FileUp className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                      <span>Impor CV (PDF / DOCX)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenTranslateModal();
                      }}
                      className="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-[13px] font-medium text-primary hover:bg-neutral"
                    >
                      <Languages className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                      <span>Terjemahkan CV (EN ↔ ID)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openExportDialog("json")}
                      className="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-[13px] font-medium text-primary hover:bg-neutral"
                    >
                      <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ekspor Cadangan JSON</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        fileInputRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-[13px] font-medium text-primary hover:bg-neutral"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Impor Cadangan JSON</span>
                    </button>
                    <div className="my-1.5 border-t border-outline" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        onRequestResetBlank();
                      }}
                      className="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-[13px] font-medium text-error hover:bg-error/5"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kosongkan Lembar Ini</span>
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Load Sample Menu */}
              <div className="relative">
                <button
                  type="button"
                  aria-label="Muat Contoh"
                  aria-expanded={openMenu === "samples"}
                  aria-haspopup="menu"
                  onClick={() => setOpenMenu(openMenu === "samples" ? null : "samples")}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-sm border border-transparent px-2 text-[12.5px] font-semibold text-primary transition-colors hover:border-outline hover:bg-surface xl:gap-1.5 xl:px-2.5"
                >
                  <Sparkles className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                  <span>
                    <span className="hidden xl:inline">Muat </span>Contoh
                  </span>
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

              {/* Direct Import PDF / DOCX CV Trigger (icon-only at md tablet so Tier 2 stays 1 row, labeled at lg+) */}
              <button
                type="button"
                data-testid="toolbar-import-cv-button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenImportCvModal();
                }}
                aria-label="Impor CV (PDF atau DOCX)"
                title="Impor CV (PDF / DOCX)"
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center gap-1 rounded-sm border border-transparent px-2 text-[12.5px] font-semibold text-primary transition-colors hover:border-outline hover:bg-surface xl:gap-1.5 xl:px-2.5"
              >
                <FileUp className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                <span className="hidden lg:inline">Impor CV</span>
              </button>

              {/* Toggle & Reorder Sections Menu */}
              <div className="relative">
                <button
                  type="button"
                  aria-label={`Seksi (${visibleCount}/${CV_SECTION_KEYS.length})`}
                  aria-expanded={openMenu === "sections"}
                  aria-haspopup="menu"
                  onClick={() => setOpenMenu(openMenu === "sections" ? null : "sections")}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-sm border border-transparent px-2 text-[12.5px] font-semibold text-primary transition-colors hover:border-outline hover:bg-surface xl:gap-1.5 xl:px-2.5"
                >
                  <LayoutList className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                  <span>
                    Seksi
                    <span className="hidden xl:inline">
                      {" "}
                      ({visibleCount}/{CV_SECTION_KEYS.length})
                    </span>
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
                        const visible = isSectionVisible(cvDoc, key);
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
                className="mx-1 hidden h-4 w-px bg-outline xl:inline-block"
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
                  aria-pressed={cvDoc.cvLocale === "en"}
                  onClick={() => setLocale("en")}
                  className={`min-h-[30px] rounded-[3px] px-2.5 text-[12px] font-semibold transition-colors ${
                    cvDoc.cvLocale === "en"
                      ? "bg-primary text-on-primary"
                      : "text-secondary hover:text-primary"
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  aria-pressed={cvDoc.cvLocale === "id"}
                  onClick={() => setLocale("id")}
                  className={`min-h-[30px] rounded-[3px] px-2.5 text-[12px] font-semibold transition-colors ${
                    cvDoc.cvLocale === "id"
                      ? "bg-primary text-on-primary"
                      : "text-secondary hover:text-primary"
                  }`}
                >
                  ID
                </button>
              </div>
            </div>

            {/* Right side: Live A4 page count, headroom tooltip & interactive ATS Score trigger */}
            <div className="flex items-center gap-1.5 lg:gap-2">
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
                    data-testid="a4-page-capsule"
                    title={badgeTitle}
                    aria-label={badgeTitle}
                    className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium whitespace-nowrap lg:inline-flex ${
                      isWarningCapsule
                        ? "border-warning/40 bg-warning/10 text-warning"
                        : "border-outline bg-surface text-secondary"
                    }`}
                  >
                    <span data-testid="a4-page-count-badge">{pageCount} Hal. A4</span>
                    {pageBudget && pageBudget.fillPercent > 0 ? (
                      <>
                        <span
                          aria-hidden="true"
                          className={`hidden h-3 w-px min-[1100px]:inline-block ${
                            isWarningCapsule ? "bg-warning/35" : "bg-outline"
                          }`}
                        />
                        <span
                          data-testid="a4-page-headroom"
                          className={`tabular-metric hidden min-[1100px]:inline ${
                            isTightPage ? "font-semibold text-warning" : ""
                          }`}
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

              <button
                type="button"
                onClick={onOpenAtsDrawer}
                aria-label={`Skor ATS ${atsScore} dari 100`}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-outline bg-surface px-2.5 py-1 text-[12px] font-semibold text-primary transition-colors hover:border-tertiary hover:bg-neutral lg:px-3"
              >
                <Gauge className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                <span className="hidden lg:inline">Skor ATS</span>
                <AtsBadge variant={scoreVariant} className="px-1.5 py-0 text-[11px]">
                  {atsScore}/100
                </AtsBadge>
              </button>

              <span className="h-4 w-px bg-outline" aria-hidden="true" />

              {/* Google Docs-style Minimize/Expand Tier 1 Header Chevron */}
              <button
                type="button"
                onClick={toggleHeaderMinimized}
                aria-expanded={!isHeaderMinimized}
                aria-controls="aksara-header-tier-1"
                aria-label={
                  isHeaderMinimized
                    ? "Tampilkan baris navigasi atas (Ctrl+Shift+F)"
                    : "Sembunyikan baris navigasi atas (Ctrl+Shift+F)"
                }
                title={
                  isHeaderMinimized
                    ? "Tampilkan baris atas (Ctrl+Shift+F)"
                    : "Sembunyikan baris atas (Ctrl+Shift+F)"
                }
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-transparent text-secondary transition-colors hover:border-outline hover:bg-surface hover:text-primary focus-visible:outline-2 focus-visible:outline-tertiary"
              >
                <ChevronUp
                  className={`h-4 w-4 transition-transform duration-200 ${
                    isHeaderMinimized ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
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
        document={cvDoc}
        pageCount={pageCount}
        pageBudget={pageBudget}
        canUndo={canUndo}
        canRedo={canRedo}
        zoom={zoom}
        onClose={() => setMobileMenuOpen(false)}
        onPreviewSample={onPreviewSample}
        onResetBlank={onRequestResetBlank}
        onLocaleChange={setLocale}
        onToggleSection={onToggleSection}
        onMoveSection={onMoveSection}
        onResetSectionOrder={onResetSectionOrder}
        onUndo={onUndo}
        onRedo={onRedo}
        onRequestExportJson={() => openExportDialog("json")}
        onTriggerImportJson={() => fileInputRef.current?.click()}
        onOpenImportCvModal={onOpenImportCvModal}
        onOpenTranslateModal={onOpenTranslateModal}
      />

      <ExportFilenameDialog
        format={exportDialogFormat}
        defaultFilename={defaultExportFilename}
        submitting={isExportSubmitting}
        onConfirm={(filename) => void handleConfirmExport(filename)}
        onCancel={() => {
          if (!isExportSubmitting) setExportDialogFormat(null);
        }}
      />
    </>
  );
}
