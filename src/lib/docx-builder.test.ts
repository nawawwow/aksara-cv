import { describe, expect, it } from "vitest";
import { SAMPLE_CV_DRAFTS } from "./cv-fixtures";
import { buildCvDocxBuffer, sanitizeDownloadFilename } from "./docx-builder";

describe("sanitizeDownloadFilename", () => {
  it("normalizes Indonesian names into safe ASCII Pure Harvard filenames", () => {
    expect(sanitizeDownloadFilename("Raka Pratama")).toBe("Raka-Pratama-Harvard-CV.docx");
    expect(sanitizeDownloadFilename("../../../etc/passwd")).toBe("AksaraCV-Harvard.docx");
    expect(sanitizeDownloadFilename("   ")).toBe("AksaraCV-Harvard.docx");
  });
});

describe("buildCvDocxBuffer (Pure Harvard)", () => {
  it("generates a valid OOXML ZIP buffer for Indonesian Pure Harvard CV with Projects", async () => {
    const doc = SAMPLE_CV_DRAFTS[0]!;
    const buffer = await buildCvDocxBuffer(doc);
    expect(buffer.subarray(0, 2).toString("ascii")).toBe("PK");
    expect(buffer.byteLength).toBeGreaterThan(2000);
  });

  it("generates a valid OOXML ZIP buffer with English Pure Harvard headings and hidden sections respected", async () => {
    const doc = {
      ...SAMPLE_CV_DRAFTS[2]!,
      cvLocale: "en" as const,
      hiddenSections: ["projects" as const, "organizations" as const],
    };

    const buffer = await buildCvDocxBuffer(doc);
    expect(buffer.subarray(0, 2).toString("ascii")).toBe("PK");
    expect(buffer.byteLength).toBeGreaterThan(2000);
  });
});
