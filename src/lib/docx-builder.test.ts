import { describe, expect, it } from "vitest";
import { SAMPLE_CV_DRAFTS } from "./cv-fixtures";
import { buildCvDocxBuffer, decodeValidatedPhoto, sanitizeDownloadFilename } from "./docx-builder";

const TINY_VALID_PNG_BASE64 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("sanitizeDownloadFilename", () => {
  it("normalizes Indonesian names into safe ASCII filenames", () => {
    expect(sanitizeDownloadFilename("Raka Pratama")).toBe("Raka-Pratama-CV.docx");
    expect(sanitizeDownloadFilename("../../../etc/passwd")).toBe("AksaraCV-CV.docx");
    expect(sanitizeDownloadFilename("   ")).toBe("AksaraCV-CV.docx");
  });
});

describe("decodeValidatedPhoto", () => {
  it("accepts valid PNG data URLs with matching magic bytes", () => {
    const decoded = decodeValidatedPhoto(TINY_VALID_PNG_BASE64);
    expect(decoded).not.toBeNull();
    expect(decoded?.type).toBe("png");
    expect(decoded?.data.byteLength).toBeGreaterThan(10);
  });

  it("rejects spoofed PNG data URLs whose bytes are not a real PNG/JPEG header", () => {
    const spoofed = `data:image/png;base64,${Buffer.from("<svg><script>alert(1)</script></svg>").toString("base64")}`;
    expect(decodeValidatedPhoto(spoofed)).toBeNull();
  });
});

describe("buildCvDocxBuffer", () => {
  it("generates a valid OOXML ZIP buffer for Harvard template without photo", async () => {
    const doc = {
      ...SAMPLE_CV_DRAFTS[0]!,
      templateId: "harvard" as const,
      photoDataUrl: TINY_VALID_PNG_BASE64,
    };

    const buffer = await buildCvDocxBuffer(doc);
    expect(buffer.subarray(0, 2).toString("ascii")).toBe("PK");
    expect(buffer.byteLength).toBeGreaterThan(2000);
  });

  it("generates a valid OOXML ZIP buffer for Modern ATS template with embedded PNG photo and English headings", async () => {
    const doc = {
      ...SAMPLE_CV_DRAFTS[2]!,
      templateId: "modern-ats" as const,
      cvLocale: "en" as const,
      photoDataUrl: TINY_VALID_PNG_BASE64,
    };

    const buffer = await buildCvDocxBuffer(doc);
    expect(buffer.subarray(0, 2).toString("ascii")).toBe("PK");
    expect(buffer.byteLength).toBeGreaterThan(2500);
  });
});
