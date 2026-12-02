"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FileUp,
  Gauge,
  Loader2,
  RefreshCw,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui";
import {
  importCvApiResponseSchema,
  summarizeImportedCvDocument,
  validateImportFileMeta,
  type ImportCvApiResponse,
  type ImportCvFileType,
} from "@/lib/ai-import";
import { evaluateAtsScore, getAtsScoreVariant } from "@/lib/ats-scorer";
import type { CvDocument } from "@/lib/cv-schema";
import { useDialogA11y } from "./use-dialog-a11y";

export type ImportPostApplyAction = "none" | "ats" | "interview";

export interface CvImportModalProps {
  open: boolean;
  hasExistingContent: boolean;
  jobDescription: string;
  onApplyDocument: (
    doc: CvDocument,
    fileType: ImportCvFileType,
    postAction?: ImportPostApplyAction
  ) => void;
  onClose: () => void;
}

type ModalState =
  | { phase: "idle" }
  | { phase: "analyzing"; fileName: string }
  | { phase: "error"; message: string; retryFile: File | null }
  | { phase: "preview"; fileName: string; result: ImportCvApiResponse };

function formatFileSizeKb(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function CvImportModalInner({
  hasExistingContent,
  jobDescription,
  onApplyDocument,
  onClose,
}: Omit<CvImportModalProps, "open">) {
  const panelRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [state, setState] = useState<ModalState>({ phase: "idle" });
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const abortInFlight = useCallback(() => {
    const controller = abortControllerRef.current;
    abortControllerRef.current = null;
    if (controller) {
      try {
        controller.abort();
      } catch {
        // Ignore abort cleanup errors
      }
    }
  }, []);

  const handleClose = useCallback(() => {
    abortInFlight();
    onClose();
  }, [abortInFlight, onClose]);

  useDialogA11y({
    open: true,
    containerRef: panelRef,
    onClose: handleClose,
  });

  useEffect(() => {
    return () => {
      abortInFlight();
    };
  }, [abortInFlight]);

  const analyzeFile = useCallback(
    async (file: File) => {
      const check = validateImportFileMeta({
        name: file.name,
        size: file.size,
        type: file.type,
      });

      if (!check.ok) {
        setState({ phase: "error", message: check.error, retryFile: null });
        return;
      }

      abortInFlight();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setState({ phase: "analyzing", fileName: `${file.name} (${formatFileSizeKb(file.size)})` });

      try {
        const formData = new FormData();
        formData.append("file", file);

        const response = await fetch("/api/ai/import-cv", {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });

        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }

        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) {
          setState({
            phase: "error",
            message:
              payload.error ||
              "Layanan Impor CV AI sedang tidak tersedia. Silakan klik Coba Lagi beberapa saat lagi.",
            retryFile: response.status >= 500 || response.status === 429 ? file : null,
          });
          return;
        }

        const parsed = importCvApiResponseSchema.safeParse(payload);
        if (!parsed.success) {
          setState({
            phase: "error",
            message: "Respons ekstraksi CV tidak valid. Silakan klik Coba Lagi.",
            retryFile: file,
          });
          return;
        }

        setState({
          phase: "preview",
          fileName: file.name,
          result: parsed.data,
        });
      } catch (err) {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        if (err instanceof Error && err.name === "AbortError") {
          setState({ phase: "idle" });
          return;
        }
        setState({
          phase: "error",
          message: "Gagal terhubung ke layanan Impor CV AI. Periksa koneksi lalu klik Coba Lagi.",
          retryFile: file,
        });
      }
    },
    [abortInFlight]
  );

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void analyzeFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDraggingOver(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    void analyzeFile(file);
  };

  const previewAts = useMemo(() => {
    if (state.phase !== "preview") return null;
    return evaluateAtsScore(state.result.document, jobDescription);
  }, [jobDescription, state]);

  const previewAtsActionableWarnings = useMemo(() => {
    if (!previewAts) return [];
    return previewAts.warnings.filter((w) => w.severity !== "pass").slice(0, 2);
  }, [previewAts]);

  const summaryItems = useMemo(() => {
    if (state.phase !== "preview") return [];
    return summarizeImportedCvDocument(state.result.document);
  }, [state]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aksara-import-cv-title"
      aria-describedby="aksara-import-cv-desc"
      className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-primary/45 p-4 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-md border border-outline bg-surface shadow-2xl focus:outline-none"
      >
        {/* Modal Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-outline px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tertiary/10 text-tertiary">
              <FileUp className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="aksara-import-cv-title" className="text-[15px] font-bold text-primary">
                Impor CV (PDF / DOCX)
              </h2>
              <p
                id="aksara-import-cv-desc"
                className="mt-0.5 text-[12.5px] leading-relaxed text-secondary"
              >
                Unggah CV lama Anda untuk langsung disusun ke format Pure Harvard ATS.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup dialog impor CV"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-secondary transition-colors hover:bg-neutral hover:text-primary focus-visible:outline-2 focus-visible:outline-tertiary sm:h-9 sm:w-9"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Hidden native file input */}
        <input
          ref={fileInputRef}
          type="file"
          data-testid="cv-import-file-input"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={handleFileInputChange}
          className="hidden"
          aria-label="Pilih file CV PDF atau DOCX"
        />

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {state.phase === "idle" ? (
            <div
              data-testid="cv-import-dropzone"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                setIsDraggingOver(false);
              }}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center rounded-md border-2 border-dashed px-5 py-9 text-center transition-colors ${
                isDraggingOver
                  ? "border-tertiary bg-tertiary/5"
                  : "border-outline bg-neutral/60 hover:border-tertiary/50"
              }`}
            >
              <span
                aria-hidden="true"
                className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-outline bg-surface text-tertiary"
              >
                <Upload className="h-5 w-5" />
              </span>
              <p className="text-[14px] font-semibold text-primary">
                Tarik &amp; lepaskan file CV di sini
              </p>
              <p className="mt-1 max-w-xs text-[12.5px] leading-relaxed text-secondary">
                Mendukung file <strong>.pdf</strong> (termasuk desain 2 kolom / hasil scan) dan{" "}
                <strong>.docx</strong> · Maksimal 4 MB.
              </p>
              <Button
                type="button"
                variant="primary"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 min-h-[44px] px-4 text-[13px]"
              >
                <FileUp className="h-4 w-4" aria-hidden="true" />
                <span>Pilih File PDF / DOCX</span>
              </Button>
            </div>
          ) : null}

          {state.phase === "analyzing" ? (
            <div
              role="status"
              aria-live="polite"
              data-testid="cv-import-loading"
              className="flex flex-col items-center justify-center gap-3 py-10 text-center"
            >
              <div className="flex items-center justify-center gap-2.5 text-[14px] font-medium text-primary">
                <Loader2 className="h-4 w-4 animate-spin text-tertiary" aria-hidden="true" />
                <span>Menganalisis struktur CV kamu...</span>
              </div>
              <p className="max-w-full truncate font-mono text-[12px] text-secondary">
                {state.fileName}
              </p>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  abortInFlight();
                  setState({ phase: "idle" });
                }}
                className="mt-2 min-h-[44px] px-4 text-[12.5px]"
              >
                Batalkan
              </Button>
            </div>
          ) : null}

          {state.phase === "error" ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-error/30 bg-error/5 p-4 text-[13.5px] text-primary"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                <p className="leading-relaxed">{state.message}</p>
              </div>
              <div className="flex flex-col-reverse items-stretch justify-end gap-2 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setState({ phase: "idle" });
                    fileInputRef.current?.click();
                  }}
                  className="min-h-[44px] px-4 text-[13px]"
                >
                  Pilih File Lain
                </Button>
                {state.retryFile ? (
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => {
                      if (state.retryFile) void analyzeFile(state.retryFile);
                    }}
                    className="min-h-[44px] px-4 text-[13px]"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>Coba Lagi</span>
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          {state.phase === "preview" && previewAts ? (
            <div className="space-y-4">
              {/* Extracted File Metadata */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-outline bg-neutral/60 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
                  <span className="truncate text-[13px] font-semibold text-primary">
                    {state.fileName}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="rounded border border-outline bg-surface px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-secondary uppercase">
                    {state.result.fileType}
                  </span>
                  <span
                    data-testid="import-detected-locale"
                    className="rounded border border-tertiary/30 bg-tertiary/10 px-2 py-0.5 text-[11px] font-semibold text-tertiary"
                  >
                    {state.result.detectedLocale === "en" ? "English" : "Bahasa Indonesia"}
                  </span>
                </div>
              </div>

              {/* Deterministic ATS Score Preview */}
              <div
                data-testid="import-ats-preview"
                className="rounded-md border border-outline bg-neutral/70 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-primary">
                    Estimasi Skor ATS
                  </span>
                  <span
                    data-testid="import-ats-score-badge"
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[12px] font-bold ${
                      getAtsScoreVariant(previewAts.score) === "pass"
                        ? "border-tertiary/30 bg-tertiary/10 text-tertiary"
                        : getAtsScoreVariant(previewAts.score) === "warn"
                          ? "border-warning/30 bg-warning/10 text-warning"
                          : "border-error/30 bg-error/10 text-error"
                    }`}
                  >
                    {previewAts.score}/100
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                  {[
                    { label: "Kelengkapan", value: `${previewAts.breakdown.completeness}/30` },
                    { label: "Metrik", value: `${previewAts.breakdown.impactMetrics}/20` },
                    { label: "Kata Kerja", value: `${previewAts.breakdown.actionVerbs}/15` },
                    { label: "Kata Kunci", value: `${previewAts.breakdown.keywordMatch}/25` },
                    { label: "Format", value: `${previewAts.breakdown.formatting}/10` },
                  ].map((metric) => (
                    <div
                      key={metric.label}
                      className="rounded border border-outline/70 bg-surface px-2 py-1.5 text-center"
                    >
                      <div className="text-[10.5px] text-secondary">{metric.label}</div>
                      <div className="font-mono text-[12px] font-semibold text-primary">
                        {metric.value}
                      </div>
                    </div>
                  ))}
                </div>

                {previewAtsActionableWarnings.length > 0 ? (
                  <ul className="mt-2.5 space-y-1 text-[11.5px] text-secondary">
                    {previewAtsActionableWarnings.map((warning) => (
                      <li key={warning.id} className="flex items-start gap-1.5">
                        <span aria-hidden="true" className="text-warning">
                          •
                        </span>
                        <span>{warning.message}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              {/* Extracted Sections Summary */}
              {summaryItems.length > 0 ? (
                <ul className="space-y-1.5 rounded-md border border-outline bg-surface p-3 text-[12.5px]">
                  {summaryItems.map((item) => (
                    <li key={item.section} className="flex items-baseline justify-between gap-3">
                      <span className="shrink-0 font-semibold text-primary">{item.section}</span>
                      <span className="truncate text-right text-secondary">{item.detail}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {/* Honest Extraction Warnings */}
              {state.result.warnings.length > 0 ? (
                <ul className="space-y-1 rounded-md border border-warning/30 bg-warning/5 p-3 text-[12px] text-secondary">
                  {state.result.warnings.map((warning, idx) => (
                    <li key={`warn-${idx}`} className="flex items-start gap-1.5">
                      <span aria-hidden="true" className="text-warning">
                        •
                      </span>
                      <span>{warning}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              <p className="text-[12px] leading-relaxed text-secondary">
                {hasExistingContent
                  ? "Lembar CV Anda saat ini berisi data. Menekan Terapkan akan meminta konfirmasi penggantian dan tetap dapat dibatalkan lewat Undo (Ctrl+Z)."
                  : "Setelah diterapkan, Anda dapat langsung menyunting seluruh teks di lembar A4 atau membatalkannya lewat Undo (Ctrl+Z)."}
              </p>

              <div className="flex flex-col-reverse items-stretch justify-end gap-2 pt-1 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setState({ phase: "idle" });
                    fileInputRef.current?.click();
                  }}
                  className="min-h-[44px] px-4 text-[13px]"
                >
                  Pilih File Lain
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() =>
                    onApplyDocument(state.result.document, state.result.fileType, "none")
                  }
                  className="min-h-[44px] px-4 text-[13px]"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Terapkan ke Lembar CV</span>
                </Button>
              </div>

              {/* Actionable 1-Click Post-Import ATS Handoff */}
              <div
                data-testid="import-post-handoff"
                className="rounded-md border border-outline/80 bg-neutral/50 p-3"
              >
                <p className="text-[11.5px] font-semibold text-primary">
                  Ingin langsung optimalkan skor ATS setelah impor?
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    data-testid="import-apply-open-ats"
                    onClick={() =>
                      onApplyDocument(state.result.document, state.result.fileType, "ats")
                    }
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-sm border border-outline bg-surface px-3 text-[12px] font-semibold text-primary transition-colors hover:bg-neutral focus-visible:outline-2 focus-visible:outline-tertiary sm:min-h-[36px]"
                  >
                    <Gauge className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                    <span>Terapkan &amp; Cek ATS</span>
                  </button>
                  <button
                    type="button"
                    data-testid="import-apply-open-interview"
                    onClick={() =>
                      onApplyDocument(state.result.document, state.result.fileType, "interview")
                    }
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-sm border border-tertiary/40 bg-tertiary/10 px-3 text-[12px] font-semibold text-tertiary transition-colors hover:bg-tertiary hover:text-on-tertiary focus-visible:outline-2 focus-visible:outline-tertiary sm:min-h-[36px]"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Optimalkan di Wawancara AI</span>
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Accessible drag-and-drop PDF/DOCX CV import modal with Gemini structured extraction preview,
 * deterministic ATS score estimation, and clean AbortController cancellation.
 */
export function CvImportModal({
  open,
  hasExistingContent,
  jobDescription,
  onApplyDocument,
  onClose,
}: CvImportModalProps) {
  if (!open) return null;

  return (
    <CvImportModalInner
      hasExistingContent={hasExistingContent}
      jobDescription={jobDescription}
      onApplyDocument={onApplyDocument}
      onClose={onClose}
    />
  );
}
