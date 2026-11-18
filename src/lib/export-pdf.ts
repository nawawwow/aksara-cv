import type { CvDocument } from "./cv-schema";

/**
 * Formats a clean browser document title used as the default filename in "Save as PDF".
 */
export function formatPdfDocumentTitle(fullName: string): string {
  const cleaned = fullName.trim().replace(/[<>:"/\\|?*]+/g, "");
  return cleaned ? `${cleaned} - CV` : "AksaraCV - CV";
}

/**
 * Triggers browser-native vector A4 print/PDF export while preserving the original page title.
 */
export function triggerA4PdfPrint(doc: Pick<CvDocument, "fullName">): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const previousTitle = document.title;
  document.title = formatPdfDocumentTitle(doc.fullName);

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
  const safeName = fallbackName
    .trim()
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .replace(/\s+/g, "-");
  return safeName ? `${safeName}-CV.docx` : "AksaraCV-CV.docx";
}

/**
 * Requests an ATS-safe .docx export from /api/export/docx and triggers a browser file download.
 */
export async function downloadDocxFile(
  doc: CvDocument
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
    const filename = extractFilenameFromHeader(
      response.headers.get("Content-Disposition"),
      doc.fullName
    );
    const objectUrl = URL.createObjectURL(blob);

    try {
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Terjadi kendala jaringan saat mengunduh DOCX. Coba lagi beberapa saat.",
    };
  }
}
