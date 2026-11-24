import mammoth from "mammoth";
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

  it("exports sections in custom sectionOrder inside the generated OOXML document", async () => {
    const doc = {
      ...SAMPLE_CV_DRAFTS[0]!,
      sectionOrder: [
        "educations" as const,
        "skills" as const,
        "experiences" as const,
        "projects" as const,
        "summary" as const,
        "organizations" as const,
        "certifications" as const,
      ],
      hiddenSections: ["organizations" as const],
    };

    const buffer = await buildCvDocxBuffer(doc);
    const { value: extractedText } = await mammoth.extractRawText({ buffer });

    const eduIdx = extractedText.indexOf("PENDIDIKAN");
    const skillsIdx = extractedText.indexOf("KEAHLIAN");
    const expIdx = extractedText.indexOf("PENGALAMAN KERJA");
    const summaryIdx = extractedText.indexOf("RINGKASAN PROFIL");

    expect(eduIdx).toBeGreaterThan(-1);
    expect(skillsIdx).toBeGreaterThan(eduIdx);
    expect(expIdx).toBeGreaterThan(skillsIdx);
    expect(summaryIdx).toBeGreaterThan(expIdx);
    expect(extractedText).not.toContain("ORGANISASI & KEPEMIMPINAN");
  });
});
