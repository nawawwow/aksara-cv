import { z } from "zod";
import { mergeInterviewPatchIntoCv, type InterviewDraftPatch } from "./ai-interview";
import { createEmptyCvDraft } from "./cv-fixtures";
import {
  cvDocumentSchema,
  cvLocaleSchema,
  hasEducationContent,
  hasExperienceContent,
  hasOrganizationContent,
  hasProjectContent,
  type CvDocument,
  type CvLocale,
  type CvSectionKey,
} from "./cv-schema";

/**
 * Maximum uploaded CV file size (4 MB) so multipart/form-data requests stay safely
 * beneath Vercel Serverless Functions' hard 4.5 MB payload limit.
 */
export const MAX_IMPORT_CV_BYTES = 4 * 1024 * 1024;

export type ImportCvFileType = "pdf" | "docx";

export interface ImportCvSummaryItem {
  section: string;
  detail: string;
}

export const importCvApiResponseSchema = z.object({
  document: cvDocumentSchema,
  detectedLocale: cvLocaleSchema,
  fileType: z.enum(["pdf", "docx"]),
  warnings: z.array(z.string().trim().min(1).max(240)).max(6),
});

export type ImportCvApiResponse = z.infer<typeof importCvApiResponseSchema>;

export function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  );
}

export function hasDocxZipMagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

export function detectImportFileType(file: {
  name: string;
  type: string;
}): ImportCvFileType | null {
  const lowerName = file.name.trim().toLowerCase();
  if (lowerName.endsWith(".pdf") || file.type === "application/pdf") {
    return "pdf";
  }
  if (
    lowerName.endsWith(".docx") ||
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }
  return null;
}

/**
 * Validates file metadata client-side and server-side before parsing/uploading.
 */
export function validateImportFileMeta(file: {
  name: string;
  size: number;
  type: string;
}): { ok: true; fileType: ImportCvFileType } | { ok: false; error: string; status: 400 | 413 } {
  if (!file || file.size <= 0) {
    return {
      ok: false,
      status: 400,
      error: "File CV kosong atau tidak dapat dibaca. Pilih file PDF atau DOCX yang valid.",
    };
  }

  if (file.size > MAX_IMPORT_CV_BYTES) {
    return {
      ok: false,
      status: 413,
      error:
        "Ukuran file melebihi batas maksimal 4 MB. Silakan kompres file CV Anda terlebih dahulu.",
    };
  }

  const fileType = detectImportFileType(file);
  if (!fileType) {
    return {
      ok: false,
      status: 400,
      error: "Format file tidak didukung. Unggah file berformat .pdf atau .docx.",
    };
  }

  return { ok: true, fileType };
}

/**
 * Converts a structured AI extraction patch + auto-detected locale into a fully validated
 * Pure Harvard CvDocument, automatically hiding optional sections that were absent from the file.
 */
export function buildImportedCvDocument(
  patch: InterviewDraftPatch,
  detectedLocale: CvLocale
): CvDocument {
  const starter = createEmptyCvDraft({
    id: "aksara-cv-document",
    draftTitle: "CV Harvard",
    cvLocale: detectedLocale,
  });

  const merged = mergeInterviewPatchIntoCv(starter, patch);

  const hiddenOptionalSections: CvSectionKey[] = [];
  if (!merged.summary.trim()) {
    hiddenOptionalSections.push("summary");
  }
  if (!(merged.projects ?? []).some(hasProjectContent)) {
    hiddenOptionalSections.push("projects");
  }
  if (!merged.organizations.some(hasOrganizationContent)) {
    hiddenOptionalSections.push("organizations");
  }
  if (!merged.certifications.some((item) => item.trim().length > 0)) {
    hiddenOptionalSections.push("certifications");
  }

  return cvDocumentSchema.parse({
    ...merged,
    id: "aksara-cv-document",
    draftTitle: "CV Harvard",
    templateId: "harvard",
    cvLocale: detectedLocale,
    hiddenSections: hiddenOptionalSections,
  });
}

/**
 * Generates concise Indonesian section summary items for the import preview card.
 */
export function summarizeImportedCvDocument(doc: CvDocument): ImportCvSummaryItem[] {
  const items: ImportCvSummaryItem[] = [];

  const identityParts = [
    doc.fullName.trim() ? doc.fullName.trim() : null,
    doc.headline.trim() ? doc.headline.trim() : null,
  ].filter(Boolean);
  if (identityParts.length > 0) {
    items.push({ section: "Identitas", detail: identityParts.join(" · ") });
  }

  const contactParts = [
    doc.contact.location.trim() ? "Lokasi" : null,
    doc.contact.phone.trim() ? "Telepon" : null,
    doc.contact.email.trim() ? "Email" : null,
    doc.contact.linkedin?.trim() ? "LinkedIn" : null,
    doc.contact.portfolio?.trim() ? "Portofolio" : null,
  ].filter(Boolean);
  if (contactParts.length > 0) {
    items.push({ section: "Kontak", detail: contactParts.join(", ") });
  }

  if (doc.summary.trim()) {
    items.push({ section: "Ringkasan Profil", detail: "Terekstrak dari CV" });
  }

  const expCount = doc.experiences.filter(hasExperienceContent).length;
  if (expCount > 0) {
    items.push({ section: "Pengalaman Kerja", detail: `${expCount} entri ditemukan` });
  }

  const projCount = (doc.projects ?? []).filter(hasProjectContent).length;
  if (projCount > 0) {
    items.push({ section: "Proyek", detail: `${projCount} proyek ditemukan` });
  }

  const eduCount = doc.educations.filter(hasEducationContent).length;
  if (eduCount > 0) {
    items.push({ section: "Pendidikan", detail: `${eduCount} riwayat ditemukan` });
  }

  const orgCount = doc.organizations.filter(hasOrganizationContent).length;
  if (orgCount > 0) {
    items.push({ section: "Organisasi", detail: `${orgCount} entri ditemukan` });
  }

  const skillCount = doc.skills.filter((s) => s.trim().length > 0).length;
  if (skillCount > 0) {
    items.push({ section: "Keahlian", detail: `${skillCount} keahlian ditemukan` });
  }

  const certCount = doc.certifications.filter((c) => c.trim().length > 0).length;
  if (certCount > 0) {
    items.push({ section: "Sertifikasi", detail: `${certCount} sertifikasi ditemukan` });
  }

  return items;
}
