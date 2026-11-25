import type { CvDocument } from "./cv-schema";

export type ExportFileFormat = "pdf" | "docx" | "json";

const EXTENSION_BY_FORMAT: Record<ExportFileFormat, string> = {
  pdf: ".pdf",
  docx: ".docx",
  json: ".json",
};

function stripTrailingFormatExtension(value: string, format: ExportFileFormat): string {
  const ext = EXTENSION_BY_FORMAT[format];
  const regex = new RegExp(`\\${ext}$`, "i");
  return value.replace(regex, "").trim();
}

function cleanBaseFilename(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, " ")
    .replace(/\.{2,}/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

/**
 * Formats a clean browser document title used as the default filename in "Save as PDF".
 */
export function formatPdfDocumentTitle(fullName: string): string {
  const cleaned = cleanBaseFilename(fullName);
  return cleaned ? `${cleaned} - CV` : "AksaraCV - CV";
}

/**
 * Suggests a user-friendly base filename (without extension) for the Export Filename dialog.
 */
export function getDefaultExportFilename(fullName: string, format: ExportFileFormat): string {
  const cleaned = cleanBaseFilename(fullName);
  if (format === "pdf") {
    return cleaned ? `${cleaned} - CV` : "AksaraCV - CV";
  }

  const slug = cleaned
    .replace(/[^a-zA-Z0-9\s-_]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);

  if (format === "docx") {
    return slug ? `${slug}-CV` : "AksaraCV-Harvard";
  }

  return slug ? `${slug}-CV` : "AksaraCV-Cadangan";
}

/**
 * Sanitizes user-provided export filename input into a safe document title (PDF)
 * or downloadable filename with the correct extension (DOCX/JSON).
 */
export function sanitizeExportFilename(
  rawInput: string,
  format: ExportFileFormat,
  fallbackFullName = ""
): string {
  const stripped = stripTrailingFormatExtension(rawInput, format);
  const cleaned = cleanBaseFilename(stripped);

  if (format === "pdf") {
    return cleaned || formatPdfDocumentTitle(fallbackFullName);
  }

  const safeSlug = cleaned
    .replace(/[^a-zA-Z0-9\s-_]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);

  const base = safeSlug || getDefaultExportFilename(fallbackFullName, format);
  return `${base}${EXTENSION_BY_FORMAT[format]}`;
}

/**
 * Triggers browser-native vector A4 print/PDF export while preserving the original page title.
 */
export function triggerA4PdfPrint(
  doc: Pick<CvDocument, "fullName">,
  customFilename?: string
): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const previousTitle = document.title;
  document.title =
    customFilename !== undefined
      ? sanitizeExportFilename(customFilename, "pdf", doc.fullName)
      : formatPdfDocumentTitle(doc.fullName);

  try {
    window.print();
  } finally {
    document.title = previousTitle;
  }
}

function extractFilenameFromHeader(header: string | null, fallbackName: string): string {
  if (header) {
    const match = /filename="([^"]+)"/i.exec(header);
    if (match?.[1]) {
      return match[1];
    }
  }
  return sanitizeExportFilename("", "docx", fallbackName);
}

/**
 * Triggers a browser download for a JSON backup file using a sanitized filename.
 */
export function downloadJsonFile(
  jsonContent: string,
  customFilename: string,
  fallbackFullName = ""
): string {
  const filename = sanitizeExportFilename(customFilename, "json", fallbackFullName);
  const blob = new Blob([jsonContent], { type: "application/json" });
  const objectUrl = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

  return filename;
}

/**
 * Requests an ATS-safe .docx export from /api/export/docx and triggers a browser file download.
 */
export async function downloadDocxFile(
  doc: CvDocument,
  customFilename?: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const response = await fetch("/api/export/docx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(doc),
    });

    if (!response.ok) {
      let message = "Gagal membuat file DOCX. Periksa kembali isian CV Anda.";
      try {
        const errJson = (await response.json()) as { error?: string };
        if (errJson.error) {
          message = errJson.error;
        }
      } catch {
        // Keep default Indonesian fallback message
      }
      return { ok: false, error: message };
    }

    const blob = await response.blob();
    const filename =
      customFilename !== undefined && customFilename.trim().length > 0
        ? sanitizeExportFilename(customFilename, "docx", doc.fullName)
        : extractFilenameFromHeader(response.headers.get("Content-Disposition"), doc.fullName);
    const objectUrl = URL.createObjectURL(blob);

    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Terjadi kendala jaringan saat mengunduh DOCX. Coba lagi beberapa saat.",
    };
  }
}
