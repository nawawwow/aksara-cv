"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Copy, Download, FileDown, Plus, Printer, Trash2, Upload } from "lucide-react";
import { AlertBanner, Button, DossierCard } from "@/components/ui";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import type { CvDocument, CvLocale, TemplateId } from "@/lib/cv-schema";
import { downloadDocxFile, triggerA4PdfPrint } from "@/lib/export-pdf";
import type { StorageMode } from "@/store/indexeddb-storage";

export interface DraftToolbarProps {
  drafts: CvDocument[];
  activeDraft: CvDocument;
  storageMode: StorageMode;
  onSelectDraft: (id: string) => void;
  onCreateDraft: (templateId?: TemplateId, sampleId?: string) => void;
  onDuplicateDraft: (id: string) => void;
  onDeleteDraft: (id: string) => void;
  onUpdateActive: (patch: Partial<CvDocument>) => void;
  onExportJson: () => string;
  onImportJson: (
    jsonString: string
  ) => { ok: true; draftId: string } | { ok: false; error: string };
}

/**
 * Top workspace toolbar for multi-draft management, template/locale switching, and PDF/DOCX export.
 */
export function DraftToolbar({
  drafts,
  activeDraft,
  storageMode,
  onSelectDraft,
  onCreateDraft,
  onDuplicateDraft,
  onDeleteDraft,
  onUpdateActive,
  onExportJson,
  onImportJson,
}: DraftToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: "error" | "info"; text: string } | null>(
    null
  );

  const handleDocxExport = async () => {
    setFeedback(null);
    setExportingDocx(true);
    const result = await downloadDocxFile(activeDraft);
    setExportingDocx(false);

    if (!result.ok) {
      setFeedback({ variant: "error", text: result.error });
    } else {
      setFeedback({ variant: "info", text: "File DOCX berhasil diunduh tanpa watermark." });
    }
  };

  const handleJsonExport = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    try {
      const a = document.createElement("a");
      a.href = url;
      a.download = `${activeDraft.draftTitle.replace(/[^a-zA-Z0-9-_]+/g, "-") || "aksara-cv"}.json`;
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
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      const result = onImportJson(content);
      if (result.ok) {
        setFeedback({ variant: "info", text: "Draf JSON berhasil diimpor dan diaktifkan." });
      } else {
        setFeedback({ variant: "error", text: result.error });
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  const setTemplate = (templateId: TemplateId) => onUpdateActive({ templateId });
  const setLocale = (cvLocale: CvLocale) => onUpdateActive({ cvLocale });

  return (
    <DossierCard className="no-print">
      <div className="space-y-4">
        {storageMode !== "indexeddb" ? (
          <AlertBanner variant="warning">
            IndexedDB diblokir browser (mode privat/terbatas). Draf disimpan sementara menggunakan{" "}
            {storageMode === "localstorage" ? "localStorage" : "memori sesi"} — unduh cadangan JSON
            secara berkala.
          </AlertBanner>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="draft-selector" className="text-[13px] font-semibold text-primary">
              Draf Aktif:
            </label>
            <select
              id="draft-selector"
              value={activeDraft.id}
              onChange={(e) => onSelectDraft(e.target.value)}
              className="min-h-[44px] rounded-sm border border-outline bg-surface px-3 text-sm font-medium text-primary focus:border-tertiary focus:outline-none"
            >
              {drafts.map((draft) => (
                <option key={draft.id} value={draft.id}>
                  {draft.draftTitle || draft.fullName || "Draf Tanpa Judul"}
                </option>
              ))}
            </select>

            <Button
              variant="secondary"
              onClick={() => onCreateDraft(activeDraft.templateId)}
              title="Buat draf kosong baru"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Draf Kosong
            </Button>

            <select
              aria-label="Muat contoh CV Indonesia"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  onCreateDraft(activeDraft.templateId, e.target.value);
                  e.target.value = "";
                }
              }}
              className="min-h-[44px] rounded-sm border border-outline bg-surface px-3 text-[13px] font-semibold text-primary focus:border-tertiary focus:outline-none"
            >
              <option value="" disabled>
                + Muat Contoh CV...
              </option>
              {SAMPLE_CV_DRAFTS.map((sample) => (
                <option key={sample.id} value={sample.id}>
                  {sample.draftTitle}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => onDuplicateDraft(activeDraft.id)}>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Duplikat
            </Button>
            <Button variant="ghost" onClick={handleJsonExport}>
              <FileDown className="h-4 w-4" aria-hidden="true" />
              Ekspor JSON
            </Button>
            <Button variant="ghost" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              Impor JSON
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleJsonImport}
              className="hidden"
              aria-label="Pilih file cadangan JSON CV"
            />
            <Button variant="danger" onClick={() => onDeleteDraft(activeDraft.id)}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Hapus
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-outline pt-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2" role="group" aria-label="Pilih Template CV">
              <span className="text-[13px] font-semibold text-secondary">Template:</span>
              <Button
                variant={activeDraft.templateId === "harvard" ? "primary" : "secondary"}
                aria-pressed={activeDraft.templateId === "harvard"}
                onClick={() => setTemplate("harvard")}
              >
                Harvard ATS
              </Button>
              <Button
                variant={activeDraft.templateId === "modern-ats" ? "primary" : "secondary"}
                aria-pressed={activeDraft.templateId === "modern-ats"}
                onClick={() => setTemplate("modern-ats")}
              >
                Modern ATS
              </Button>
            </div>

            <div className="flex items-center gap-2" role="group" aria-label="Bahasa Header CV">
              <span className="text-[13px] font-semibold text-secondary">Bahasa Bagian CV:</span>
              <Button
                variant={activeDraft.cvLocale === "id" ? "primary" : "secondary"}
                aria-pressed={activeDraft.cvLocale === "id"}
                onClick={() => setLocale("id")}
              >
                Bahasa Indonesia
              </Button>
              <Button
                variant={activeDraft.cvLocale === "en" ? "primary" : "secondary"}
                aria-pressed={activeDraft.cvLocale === "en"}
                onClick={() => setLocale("en")}
              >
                Bahasa Inggris
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => void handleDocxExport()}
              disabled={exportingDocx}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {exportingDocx ? "Menyiapkan DOCX..." : "Unduh DOCX"}
            </Button>
            <Button variant="primary" onClick={() => triggerA4PdfPrint(activeDraft)}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Unduh PDF Gratis
            </Button>
          </div>
        </div>

        <p className="text-[12px] text-secondary">
          Tips PDF bebas ATS: saat dialog cetak muncul, pilih tujuan{" "}
          <strong>Simpan sebagai PDF</strong> dan matikan opsi <em>Header &amp; Footer</em>.
        </p>

        {feedback ? <AlertBanner variant={feedback.variant}>{feedback.text}</AlertBanner> : null}
      </div>
    </DossierCard>
  );
}
