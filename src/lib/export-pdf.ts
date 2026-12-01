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
 * Formats a clean browser document title used if the user prints manually via Ctrl+P.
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
  const slug = cleaned
    .replace(/[^a-zA-Z0-9\s-_]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);

  if (format === "pdf" || format === "docx") {
    return slug ? `${slug}-CV` : "AksaraCV-Harvard";
  }

  return slug ? `${slug}-CV` : "AksaraCV-Cadangan";
}

/**
 * Sanitizes user-provided export filename input into a safe downloadable filename
 * with the matching file extension (.pdf, .docx, or .json).
 */
export function sanitizeExportFilename(
  rawInput: string,
  format: ExportFileFormat,
  fallbackFullName = ""
): string {
  const stripped = stripTrailingFormatExtension(rawInput, format);
  const cleaned = cleanBaseFilename(stripped);

  const safeSlug = cleaned
    .replace(/[^a-zA-Z0-9\s-_]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);

  const base = safeSlug || getDefaultExportFilename(fallbackFullName, format);
  return `${base}${EXTENSION_BY_FORMAT[format]}`;
}

/**
 * Triggers browser-native vector A4 print while preserving the original page title.
 */
export function triggerA4PdfPrint(
  doc: Pick<CvDocument, "fullName">,
  customFilename?: string
): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const previousTitle = document.title;
  const cleanedCustom =
    customFilename !== undefined
      ? cleanBaseFilename(stripTrailingFormatExtension(customFilename, "pdf"))
      : "";
  document.title = cleanedCustom || formatPdfDocumentTitle(doc.fullName);

  try {
    window.print();
  } finally {
    document.title = previousTitle;
  }
}

function extractFilenameFromHeader(
  header: string | null,
  format: "pdf" | "docx",
  fallbackName: string
): string {
  if (header) {
    const match = /filename="([^"]+)"/i.exec(header);
    if (match?.[1]) {
      return match[1];
    }
  }
  return sanitizeExportFilename("", format, fallbackName);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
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
  triggerBlobDownload(blob, filename);
  return filename;
}

/**
 * Requests a direct ATS-safe vector .pdf export from /api/export/pdf and triggers an immediate file download.
 */
export async function downloadPdfFile(
  doc: CvDocument,
  customFilename?: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const response = await fetch("/api/export/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(doc),
    });

    if (!response.ok) {
      let message = "Gagal membuat file PDF. Periksa kembali isian CV Anda.";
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
        ? sanitizeExportFilename(customFilename, "pdf", doc.fullName)
        : extractFilenameFromHeader(
            response.headers.get("Content-Disposition"),
            "pdf",
            doc.fullName
          );
    triggerBlobDownload(blob, filename);

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Terjadi kendala jaringan saat mengunduh PDF. Coba lagi beberapa saat.",
    };
  }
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
        : extractFilenameFromHeader(
            response.headers.get("Content-Disposition"),
            "docx",
            doc.fullName
          );
    triggerBlobDownload(blob, filename);

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Terjadi kendala jaringan saat mengunduh DOCX. Coba lagi beberapa saat.",
    };
  }
}
