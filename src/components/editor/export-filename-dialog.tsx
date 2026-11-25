"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Download, FileDown, Printer, X } from "lucide-react";
import { Button } from "@/components/ui";
import type { ExportFileFormat } from "@/lib/export-pdf";
import { useDialogA11y } from "./use-dialog-a11y";

export interface ExportFilenameDialogProps {
  format: ExportFileFormat | null;
  defaultFilename: string;
  submitting?: boolean;
  onConfirm: (filename: string) => void;
  onCancel: () => void;
}

interface FormatDialogCopy {
  title: string;
  description: string;
  confirmLabel: string;
  submittingLabel: string;
  extension: string;
}

const FORMAT_COPY: Record<ExportFileFormat, FormatDialogCopy> = {
  pdf: {
    title: "Simpan sebagai PDF",
    description:
      "Masukkan nama file untuk dokumen PDF Anda. Dialog cetak browser akan terbuka dengan nama file ini.",
    confirmLabel: "Lanjut Cetak PDF",
    submittingLabel: "Menyiapkan...",
    extension: ".pdf",
  },
  docx: {
    title: "Unduh Dokumen DOCX",
    description: "Masukkan nama file Word (.docx) yang akan diunduh ke perangkat Anda.",
    confirmLabel: "Unduh DOCX",
    submittingLabel: "Menyiapkan...",
    extension: ".docx",
  },
  json: {
    title: "Simpan Cadangan JSON",
    description:
      "Simpan salinan data CV Anda dalam format JSON agar dapat diimpor kembali kapan saja.",
    confirmLabel: "Simpan JSON",
    submittingLabel: "Menyimpan...",
    extension: ".json",
  },
};

function ExportFilenameDialogInner({
  format,
  defaultFilename,
  submitting = false,
  onConfirm,
  onCancel,
}: {
  format: ExportFileFormat;
  defaultFilename: string;
  submitting?: boolean;
  onConfirm: (filename: string) => void;
  onCancel: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [filename, setFilename] = useState(defaultFilename);
  const copy = FORMAT_COPY[format];

  useDialogA11y({
    open: true,
    containerRef: panelRef,
    onClose: () => {
      if (!submitting) onCancel();
    },
  });

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    onConfirm(filename.trim() || defaultFilename);
  };

  const FormatIcon = format === "pdf" ? Printer : format === "docx" ? Download : FileDown;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aksara-export-filename-title"
      aria-describedby="aksara-export-filename-desc"
      className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-primary/45 p-4 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onCancel();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="w-full max-w-md rounded-md border border-outline bg-surface p-5 shadow-2xl focus:outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tertiary/10 text-tertiary">
              <FormatIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="aksara-export-filename-title" className="text-[15px] font-bold text-primary">
                {copy.title}
              </h2>
              <p
                id="aksara-export-filename-desc"
                className="mt-1 text-[13px] leading-relaxed text-secondary"
              >
                {copy.description}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            aria-label="Tutup dialog nama file"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-secondary transition-colors hover:bg-neutral hover:text-primary disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4">
          <label
            htmlFor="aksara-export-filename-input"
            className="mb-1.5 block text-[12px] font-semibold text-primary"
          >
            Nama File
          </label>
          <div className="flex items-stretch overflow-hidden rounded-sm border border-outline bg-surface focus-within:border-tertiary focus-within:ring-2 focus-within:ring-tertiary/15">
            <input
              ref={inputRef}
              id="aksara-export-filename-input"
              type="text"
              value={filename}
              disabled={submitting}
              onChange={(e) => setFilename(e.target.value)}
              placeholder={defaultFilename}
              maxLength={80}
              className="placeholder:text-placeholder min-h-[42px] min-w-0 flex-1 bg-transparent px-3 text-[13.5px] font-medium text-primary focus:outline-none disabled:opacity-60"
            />
            <span className="inline-flex shrink-0 items-center border-l border-outline bg-neutral px-3 font-mono text-[12px] font-semibold text-secondary select-none">
              {copy.extension}
            </span>
          </div>

          <div className="mt-5 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={onCancel}
              className="min-h-[40px] px-3.5"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={submitting}
              className="min-h-[40px] px-4"
            >
              <FormatIcon className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? copy.submittingLabel : copy.confirmLabel}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Accessible filename prompt shown before exporting PDF, DOCX, or JSON backup files.
 */
export function ExportFilenameDialog({
  format,
  defaultFilename,
  submitting = false,
  onConfirm,
  onCancel,
}: ExportFilenameDialogProps) {
  if (!format) return null;

  return (
    <ExportFilenameDialogInner
      key={`${format}:${defaultFilename}`}
      format={format}
      defaultFilename={defaultFilename}
      submitting={submitting}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
