import { afterEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_CV_DRAFTS } from "./cv-fixtures";
import { downloadDocxFile, formatPdfDocumentTitle, triggerA4PdfPrint } from "./export-pdf";

describe("export-pdf & export-docx client helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("formats clean PDF document titles from candidate fullName", () => {
    expect(formatPdfDocumentTitle("Raka Pratama")).toBe("Raka Pratama - CV");
    expect(formatPdfDocumentTitle("   ")).toBe("AksaraCV - CV");
  });

  it("sets temporary print document title around window.print() and restores original title", () => {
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
  });

  it("downloads .docx file cleanly on HTTP 200 and defers object URL revocation", async () => {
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

      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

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

      const okResult = await downloadDocxFile(sample);
      expect(okResult).toEqual({ ok: true });
      expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectUrlMock).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1000);
      expect(revokeObjectUrlMock).toHaveBeenCalledWith("blob:http://localhost/docx-1");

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
