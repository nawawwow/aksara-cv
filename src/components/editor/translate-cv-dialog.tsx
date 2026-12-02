"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Languages, Loader2, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui";
import { translateCvApiResponseSchema } from "@/lib/ai-translate";
import type { CvDocument, CvLocale } from "@/lib/cv-schema";
import { useDialogA11y } from "./use-dialog-a11y";

export type TranslateDialogMode = "locale-switch" | "explicit";

export interface TranslateCvDialogProps {
  open: boolean;
  mode: TranslateDialogMode;
  document: CvDocument;
  initialTargetLocale: CvLocale;
  currentPageCount?: number;
  onApplyHeaderOnly: (targetLocale: CvLocale) => void;
  onApplyTranslatedDocument: (doc: CvDocument, targetLocale: CvLocale) => void;
  onClose: () => void;
}

function getLocaleDisplayName(locale: CvLocale): string {
  return locale === "en" ? "English" : "Bahasa Indonesia";
}

function TranslateCvDialogContent({
  mode,
  document: cvDoc,
  initialTargetLocale,
  currentPageCount,
  onApplyHeaderOnly,
  onApplyTranslatedDocument,
  onClose,
}: Omit<TranslateCvDialogProps, "open">) {
  const panelRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [targetLocale, setTargetLocale] = useState<CvLocale>(initialTargetLocale);
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    onClose();
  };

  useDialogA11y({
    open: true,
    containerRef: panelRef,
    onClose: handleClose,
  });

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  const targetName = getLocaleDisplayName(targetLocale);
  const canSwitchHeaderOnly = targetLocale !== cvDoc.cvLocale;

  const handleRunTranslation = async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setTranslating(true);
    setError(null);

    try {
      const response = await fetch("/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document: cvDoc,
          targetLocale,
          ...(currentPageCount !== undefined ? { currentPageCount } : {}),
        }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        document?: unknown;
        targetLocale?: unknown;
      };

      if (!response.ok) {
        throw new Error(
          payload.error ||
            "Layanan Terjemahkan CV AI sedang mengalami gangguan sementara. Silakan coba lagi."
        );
      }

      const parsed = translateCvApiResponseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new Error("Respons terjemahan dari server tidak sesuai format. Silakan coba lagi.");
      }

      abortControllerRef.current = null;
      setTranslating(false);
      onApplyTranslatedDocument(parsed.data.document, parsed.data.targetLocale);
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      abortControllerRef.current = null;
      setTranslating(false);
      setError(
        err instanceof Error
          ? err.message
          : "Gagal terhubung ke layanan terjemahan AI. Periksa koneksi Anda lalu coba lagi."
      );
    }
  };

  const handleCancelTranslation = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setTranslating(false);
  };

  const dialogTitle =
    mode === "locale-switch" ? `Ubah Bahasa CV ke ${targetName}?` : "Terjemahkan Isi CV (EN ↔ ID)";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aksara-translate-dialog-title"
      aria-describedby="aksara-translate-dialog-desc"
      className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-primary/45 p-4 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !translating) handleClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="w-full max-w-lg rounded-md border border-outline bg-surface p-5 shadow-2xl focus:outline-none"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tertiary/10 text-tertiary">
            <Languages className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="aksara-translate-dialog-title" className="text-[15px] font-bold text-primary">
              {dialogTitle}
            </h2>
            <p
              id="aksara-translate-dialog-desc"
              className="mt-1 text-[13px] leading-relaxed text-secondary"
            >
              {mode === "locale-switch"
                ? `Terjemahkan seluruh isi CV ke ${targetName} dengan kata kerja aktif ATS (bisa dibatalkan lewat Ctrl+Z), atau ubah judul seksi saja secara instan.`
                : "Terjemahkan seluruh isi CV secara konsisten ke bahasa target. Fakta, angka metrik, nama perusahaan, institusi, dan tech stack tetap dipertahankan."}
            </p>
            {currentPageCount === 1 ? (
              <p className="mt-1.5 text-[11.5px] font-medium text-tertiary">
                Mode ringkas 1 Hal. A4 aktif agar hasil terjemahan tetap proporsional dalam 1
                halaman.
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup dialog terjemahan CV"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-sm text-secondary transition-colors hover:bg-neutral hover:text-primary sm:min-h-[32px] sm:min-w-[32px]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Target Language Selector (Explicit Mode) */}
        {mode === "explicit" && !translating ? (
          <div className="mt-4">
            <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-secondary uppercase">
              Bahasa Target Terjemahan
            </p>
            <div
              role="group"
              aria-label="Pilih bahasa target terjemahan CV"
              className="grid grid-cols-2 gap-1.5 rounded-sm border border-outline bg-neutral p-1"
            >
              <button
                type="button"
                aria-pressed={targetLocale === "en"}
                onClick={() => {
                  setTargetLocale("en");
                  setError(null);
                }}
                className={`min-h-[44px] rounded-[3px] px-3 text-[13px] font-semibold transition-colors sm:min-h-[38px] ${
                  targetLocale === "en"
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-secondary hover:text-primary"
                }`}
              >
                English (EN)
              </button>
              <button
                type="button"
                aria-pressed={targetLocale === "id"}
                onClick={() => {
                  setTargetLocale("id");
                  setError(null);
                }}
                className={`min-h-[44px] rounded-[3px] px-3 text-[13px] font-semibold transition-colors sm:min-h-[38px] ${
                  targetLocale === "id"
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-secondary hover:text-primary"
                }`}
              >
                Bahasa Indonesia (ID)
              </button>
            </div>
            {targetLocale === cvDoc.cvLocale ? (
              <p className="mt-1.5 text-[11.5px] text-secondary">
                Cocok untuk menormalkan CV berbahasa campuran agar 100% konsisten dalam {targetName}
                .
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Active Translating Progress */}
        {translating ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-5 flex flex-col items-center justify-center py-4 text-center"
          >
            <Loader2 className="h-5 w-5 animate-spin text-tertiary" aria-hidden="true" />
            <p className="mt-2.5 text-[13.5px] font-semibold text-primary">
              Menerjemahkan seluruh isi CV ke {targetName}...
            </p>
            <p className="mt-1 text-[12px] text-secondary">
              Angka metrik, nama perusahaan, dan tech stack tetap dipertahankan.
            </p>
            <Button
              variant="secondary"
              onClick={handleCancelTranslation}
              className="mt-4 min-h-[44px] px-4 sm:min-h-[38px]"
            >
              Batalkan
            </Button>
          </div>
        ) : null}

        {/* Inline Honest Error Banner */}
        {error && !translating ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-sm border border-error/30 bg-error/5 p-3 text-[12.5px] leading-relaxed text-error"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">{error}</span>
          </div>
        ) : null}

        {/* Action Buttons */}
        {!translating ? (
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            {canSwitchHeaderOnly ? (
              <Button
                variant="secondary"
                onClick={() => onApplyHeaderOnly(targetLocale)}
                className="min-h-[44px] px-3.5 whitespace-nowrap sm:min-h-[40px]"
              >
                Ubah Judul Seksi Saja
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={handleClose}
                className="min-h-[44px] px-3.5 whitespace-nowrap sm:min-h-[40px]"
              >
                Batal
              </Button>
            )}
            <Button
              variant="primary"
              onClick={() => void handleRunTranslation()}
              className="min-h-[44px] gap-1.5 px-3.5 whitespace-nowrap sm:min-h-[40px]"
            >
              {error ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Coba Lagi</span>
                </>
              ) : (
                <>
                  <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {mode === "locale-switch"
                      ? "Terjemahkan Seluruh CV (AI)"
                      : `Terjemahkan ke ${targetName}`}
                  </span>
                </>
              )}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Accessible cross-language CV translation dialog supporting both contextual EN|ID
 * locale switches on populated CVs and explicit whole-document translation/normalization.
 */
export function TranslateCvDialog(props: TranslateCvDialogProps) {
  if (!props.open) return null;
  return (
    <TranslateCvDialogContent
      key={`${props.mode}-${props.initialTargetLocale}`}
      mode={props.mode}
      document={props.document}
      initialTargetLocale={props.initialTargetLocale}
      currentPageCount={props.currentPageCount}
      onApplyHeaderOnly={props.onApplyHeaderOnly}
      onApplyTranslatedDocument={props.onApplyTranslatedDocument}
      onClose={props.onClose}
    />
  );
}
