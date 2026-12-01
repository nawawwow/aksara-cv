import { describe, expect, it } from "vitest";
import {
  buildImportedCvDocument,
  hasDocxZipMagicBytes,
  hasPdfMagicBytes,
  MAX_IMPORT_CV_BYTES,
  summarizeImportedCvDocument,
  validateImportFileMeta,
} from "./ai-import";

describe("ai-import domain helpers", () => {
  it("validates file size, empty files, unsupported extensions, and magic bytes", () => {
    expect(validateImportFileMeta({ name: "cv.pdf", size: 1024, type: "application/pdf" })).toEqual(
      { ok: true, fileType: "pdf" }
    );
    expect(
      validateImportFileMeta({
        name: "resume.docx",
        size: 2048,
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      })
    ).toEqual({ ok: true, fileType: "docx" });

    const emptyRes = validateImportFileMeta({
      name: "empty.pdf",
      size: 0,
      type: "application/pdf",
    });
    expect(emptyRes.ok).toBe(false);
    if (!emptyRes.ok) expect(emptyRes.status).toBe(400);

    const hugeRes = validateImportFileMeta({
      name: "huge.pdf",
      size: MAX_IMPORT_CV_BYTES + 1,
      type: "application/pdf",
    });
    expect(hugeRes.ok).toBe(false);
    if (!hugeRes.ok) expect(hugeRes.status).toBe(413);

    const unsupportedRes = validateImportFileMeta({
      name: "legacy.doc",
      size: 500,
      type: "application/msword",
    });
    expect(unsupportedRes.ok).toBe(false);

    expect(hasPdfMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe(true);
    expect(hasPdfMagicBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe(false);
    expect(hasDocxZipMagicBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe(true);
    expect(hasDocxZipMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBe(false);
  });

  it("builds a validated CvDocument with auto-detected locale, safe URL sanitization, and hidden empty optional sections", () => {
    const doc = buildImportedCvDocument(
      {
        fullName: "Nadia Kusuma",
        headline: "Backend Software Engineer",
        contact: {
          email: "nadia.kusuma@example.com",
          phone: "+62 812-0000-9999",
          location: "Bandung, Indonesia",
          linkedin: "https://linkedin.com/in/nadiakusuma",
          portfolio: "javascript:alert(1)",
        },
        summary: "",
        experiences: [
          {
            company: "PT Awan Nusantara",
            role: "Backend Engineer",
            location: "Bandung",
            period: "2023 - Present",
            highlights: ["Built Go microservices handling 10k req/min with 99.9% uptime."],
          },
        ],
        projects: [],
        educations: [
          {
            institution: "Institut Teknologi Bandung",
            degree: "B.Sc.",
            fieldOfStudy: "Informatics",
            location: "Bandung",
            period: "2019 - 2023",
            gpa: "3.81/4.00",
            highlights: [],
          },
        ],
        organizations: [],
        skills: ["Go", "PostgreSQL", "Docker"],
        certifications: [],
      },
      "en"
    );

    expect(doc.cvLocale).toBe("en");
    expect(doc.templateId).toBe("harvard");
    expect(doc.fullName).toBe("Nadia Kusuma");
    expect(doc.contact.portfolio).toBe("");
    expect(doc.contact.linkedin).toBe("https://linkedin.com/in/nadiakusuma");
    expect(doc.hiddenSections).toEqual(["summary", "projects", "organizations", "certifications"]);

    const summary = summarizeImportedCvDocument(doc);
    expect(summary.map((s) => s.section)).toEqual([
      "Identitas",
      "Kontak",
      "Pengalaman Kerja",
      "Pendidikan",
      "Keahlian",
    ]);
  });
});
