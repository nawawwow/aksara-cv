import { afterEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_CV_DRAFTS } from "./cv-fixtures";
import {
  downloadDocxFile,
  downloadJsonFile,
  formatPdfDocumentTitle,
  getDefaultExportFilename,
  sanitizeExportFilename,
  triggerA4PdfPrint,
} from "./export-pdf";

describe("export-pdf, export-docx & export-json client helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("formats default and sanitized custom filenames across PDF, DOCX, and JSON", () => {
    expect(formatPdfDocumentTitle("Raka Pratama")).toBe("Raka Pratama - CV");
    expect(formatPdfDocumentTitle("   ")).toBe("AksaraCV - CV");

    expect(getDefaultExportFilename("Raka Pratama", "pdf")).toBe("Raka Pratama - CV");
    expect(getDefaultExportFilename("Raka Pratama", "docx")).toBe("Raka-Pratama-CV");
    expect(getDefaultExportFilename("", "json")).toBe("AksaraCV-Cadangan");

    expect(sanitizeExportFilename("CV Lamaran Frontend.pdf", "pdf", "Raka Pratama")).toBe(
      "CV Lamaran Frontend"
    );
    expect(sanitizeExportFilename("CV Lamaran Frontend.docx", "docx", "Raka Pratama")).toBe(
      "CV-Lamaran-Frontend.docx"
    );
    expect(sanitizeExportFilename("../../../etc/passwd", "json", "Raka Pratama")).toBe(
      "etc-passwd.json"
    );
    expect(sanitizeExportFilename("   ", "docx", "Raka Pratama")).toBe("Raka-Pratama-CV.docx");
  });

  it("sets temporary print document title (default or custom) around window.print() and restores original title", () => {
    const originalTitle = "AksaraCV Editor";
    document.title = originalTitle;

    let titleDuringPrint = "";
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {
      titleDuringPrint = document.title;
    });

    triggerA4PdfPrint(SAMPLE_CV_DRAFTS[0]!);
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(titleDuringPrint).toBe("Raka Pratama - CV");
    expect(document.title).toBe(originalTitle);

    triggerA4PdfPrint(SAMPLE_CV_DRAFTS[0]!, "CV Raka - Frontend 2026");
    expect(printSpy).toHaveBeenCalledTimes(2);
    expect(titleDuringPrint).toBe("CV Raka - Frontend 2026");
    expect(document.title).toBe(originalTitle);
  });

  it("downloads .docx file with optional custom filename on HTTP 200 and defers object URL revocation", async () => {
    vi.useFakeTimers();
    try {
      const sample = SAMPLE_CV_DRAFTS[0]!;
      const createObjectUrlMock = vi.fn(() => "blob:http://localhost/docx-1");
      const revokeObjectUrlMock = vi.fn();
      vi.stubGlobal("URL", {
        ...URL,
        createObjectURL: createObjectUrlMock,
        revokeObjectURL: revokeObjectUrlMock,
      });

      const downloadedNames: string[] = [];
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
        this: HTMLAnchorElement
      ) {
        downloadedNames.push(this.download);
      });

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(new Uint8Array([80, 75, 3, 4]), {
            status: 200,
            headers: {
              "Content-Disposition": 'attachment; filename="Raka-Pratama-CV.docx"',
            },
          })
        )
      );

      const okResult = await downloadDocxFile(sample, "CV Raka Backend");
      expect(okResult).toEqual({ ok: true });
      expect(downloadedNames).toEqual(["CV-Raka-Backend.docx"]);
      expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectUrlMock).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1000);
      expect(revokeObjectUrlMock).toHaveBeenCalledWith("blob:http://localhost/docx-1");

      const jsonFilename = downloadJsonFile('{"fullName":"Raka"}', "Cadangan CV Raka");
      expect(jsonFilename).toBe("Cadangan-CV-Raka.json");
      expect(downloadedNames[1]).toBe("Cadangan-CV-Raka.json");

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(JSON.stringify({ error: "Format email tidak valid." }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          })
        )
      );

      const errResult = await downloadDocxFile(sample);
      expect(errResult).toEqual({ ok: false, error: "Format email tidak valid." });
    } finally {
      vi.useRealTimers();
    }
  });
});
