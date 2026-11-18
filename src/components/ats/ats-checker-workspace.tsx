"use client";

import Link from "next/link";
import { useId, useMemo, useState, type ChangeEvent } from "react";
import { FileText, FileUp, FolderOpen } from "lucide-react";
import { AlertBanner, Button, DossierCard, Textarea, buttonClassName } from "@/components/ui";
import { extractTextFromCvFile } from "@/lib/cv-text-extractor";
import { useCvStore } from "@/store/cv-store";
import { AtsTelemetryPanel } from "./ats-telemetry-panel";

type CheckerMode = "draft" | "paste" | "file";

/**
 * Standalone 3-mode ATS compatibility checker (/cek-ats) executing 100% locally in the browser.
 */
export function AtsCheckerWorkspace() {
  const fileInputId = useId();
  const draftSelectId = useId();

  const drafts = useCvStore((s) => s.drafts);
  const activeDraftId = useCvStore((s) => s.activeDraftId);
  const jobDescription = useCvStore((s) => s.jobDescription);
  const selectDraft = useCvStore((s) => s.selectDraft);
  const setJobDescription = useCvStore((s) => s.setJobDescription);

  const [mode, setMode] = useState<CheckerMode>("draft");
  const [pastedText, setPastedText] = useState("");
  const [extractedText, setExtractedText] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isLikelyScannedPdf, setIsLikelyScannedPdf] = useState(false);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === activeDraftId) ?? drafts[0]!,
    [drafts, activeDraftId]
  );

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    setIsLikelyScannedPdf(false);
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadedFileName(file.name);
    setIsParsingFile(true);
    const result = await extractTextFromCvFile(file);
    setIsParsingFile(false);

    if (!result.ok) {
      setFileError(result.error);
      setExtractedText("");
      return;
    }

    setExtractedText(result.text);
    setIsLikelyScannedPdf(result.isLikelyScannedPdf);
  };

  const telemetryInput =
    mode === "draft" ? activeDraft : mode === "paste" ? pastedText : extractedText;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-serif text-[36px] leading-[1.15] tracking-[-0.02em] text-primary sm:text-[44px]">
            Cek Skor ATS CV Anda Secara Gratis
          </h1>
          <p className="max-w-2xl text-base leading-[1.6] text-secondary">
            Pilih draf AksaraCV, tempel teks CV, atau unggah PDF/DOCX lokal. Seluruh analisis
            berjalan 100% di browser tanpa mengirim dokumen Anda ke server mana pun.
          </p>
        </div>
        <Link href="/buat-cv" className={buttonClassName("primary")}>
          Perbaiki di Editor CV
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-6">
          <DossierCard
            title="1. Sumber CV yang Diperiksa"
            description="Pilih salah satu dari 3 metode input di bawah ini."
          >
            <div className="space-y-5">
              <div
                className="grid gap-2 sm:grid-cols-3"
                role="group"
                aria-label="Pilih mode input CV"
              >
                <Button
                  variant={mode === "draft" ? "primary" : "secondary"}
                  aria-pressed={mode === "draft"}
                  onClick={() => setMode("draft")}
                >
                  <FolderOpen className="h-4 w-4" aria-hidden="true" />
                  Draf AksaraCV
                </Button>
                <Button
                  variant={mode === "paste" ? "primary" : "secondary"}
                  aria-pressed={mode === "paste"}
                  onClick={() => setMode("paste")}
                >
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  Tempel Teks CV
                </Button>
                <Button
                  variant={mode === "file" ? "primary" : "secondary"}
                  aria-pressed={mode === "file"}
                  onClick={() => setMode("file")}
                >
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  Unggah PDF / DOCX
                </Button>
              </div>

              {mode === "draft" ? (
                <div className="space-y-2">
                  <label
                    htmlFor={draftSelectId}
                    className="block text-[13px] font-semibold text-primary"
                  >
                    Pilih Draf Tersimpan (IndexedDB)
                  </label>
                  <select
                    id={draftSelectId}
                    value={activeDraft.id}
                    onChange={(e) => selectDraft(e.target.value)}
                    className="min-h-[44px] w-full rounded-sm border border-outline bg-surface px-3 text-base text-primary focus:border-tertiary focus:outline-none"
                  >
                    {drafts.map((draft) => (
                      <option key={draft.id} value={draft.id}>
                        {draft.draftTitle || draft.fullName}
                      </option>
                    ))}
                  </select>
                  <p className="text-[13px] text-secondary">
                    Menilai draf <strong>{activeDraft.fullName}</strong> (template{" "}
                    {activeDraft.templateId === "harvard" ? "Harvard ATS" : "Modern ATS"}).
                  </p>
                </div>
              ) : null}

              {mode === "paste" ? (
                <Textarea
                  label="Tempel Teks CV Anda"
                  rows={10}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="Salin lalu tempel isi CV Anda di sini (kontak, ringkasan, pengalaman kerja, pendidikan, keahlian)..."
                />
              ) : null}

              {mode === "file" ? (
                <div className="space-y-4">
                  <div className="space-y-2 rounded-sm border border-outline bg-surface-subtle p-4">
                    <label
                      htmlFor={fileInputId}
                      className="block text-[13px] font-semibold text-primary"
                    >
                      Pilih File CV (PDF atau DOCX)
                    </label>
                    <input
                      id={fileInputId}
                      type="file"
                      accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={(e) => void handleFileUpload(e)}
                      className="block min-h-[44px] w-full cursor-pointer text-sm text-secondary file:mr-3 file:min-h-[44px] file:cursor-pointer file:rounded-sm file:border file:border-outline file:bg-surface file:px-3 file:text-[13px] file:font-semibold file:text-primary"
                    />
                    <p className="text-[12px] text-secondary">
                      Maksimal 5MB. File diproses 100% di browser Anda dan tidak pernah diunggah ke
                      server.
                    </p>
                  </div>

                  {isParsingFile ? (
                    <AlertBanner variant="info">
                      Membaca teks dari {uploadedFileName ?? "file CV"}...
                    </AlertBanner>
                  ) : null}

                  {fileError ? <AlertBanner variant="error">{fileError}</AlertBanner> : null}

                  {isLikelyScannedPdf ? (
                    <AlertBanner variant="warning">
                      PDF ini kemungkinan hasil scan gambar karena hampir tidak ada teks yang
                      terbaca oleh parser ATS. Buat ulang CV teks vektor Anda di{" "}
                      <Link href="/buat-cv" className="underline">
                        Editor AksaraCV
                      </Link>
                      .
                    </AlertBanner>
                  ) : null}

                  {extractedText ? (
                    <Textarea
                      label="Hasil Ekstraksi Teks (Persis seperti yang dibaca parser ATS)"
                      rows={8}
                      value={extractedText}
                      onChange={(e) => setExtractedText(e.target.value)}
                      helperText="Anda juga dapat menyunting teks hasil ekstraksi di atas untuk simulasi perbaikan."
                    />
                  ) : null}
                </div>
              ) : null}
            </div>
          </DossierCard>
        </div>

        <div className="lg:col-span-6">
          <AtsTelemetryPanel
            title="2. Hasil Skor & Kecocokan Kata Kunci"
            cvInput={telemetryInput}
            jobDescription={jobDescription}
            onJobDescriptionChange={setJobDescription}
          />
        </div>
      </div>
    </div>
  );
}
