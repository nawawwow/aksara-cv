import { describe, expect, it } from "vitest";
import {
  CV_SECTION_LABELS,
  PHOTO_MAX_DATA_URL_LENGTH,
  cvDocumentSchema,
  getSectionLabels,
  shouldRenderPhoto,
  type CvDocument,
} from "./cv-schema";
import { SAMPLE_CV_DRAFTS, createEmptyCvDraft } from "./cv-fixtures";

function buildValidCv(overrides: Partial<CvDocument> = {}): CvDocument {
  return {
    id: "draft-1",
    draftTitle: "CV Software Engineer",
    updatedAt: "2026-11-17T10:00:00.000Z",
    templateId: "harvard",
    cvLocale: "id",
    fullName: "Raka Pratama",
    headline: "Frontend Engineer",
    contact: {
      email: "raka.pratama@example.com",
      phone: "+62 812 3456 7890",
      location: "Jakarta Selatan, Indonesia",
      linkedin: "https://linkedin.com/in/rakapratama",
      portfolio: "https://rakapratama.dev",
    },
    summary:
      "Frontend Engineer dengan pengalaman 3 tahun membangun aplikasi web Next.js yang cepat dan aksesibel.",
    experiences: [
      {
        id: "exp-1",
        role: "Frontend Developer",
        company: "PT Karya Digital Nusantara",
        location: "Jakarta",
        period: "Jan 2024 – Sekarang",
        highlights: [
          "Memangkas waktu muat halaman checkout sebesar 38% melalui code-splitting Next.js.",
        ],
      },
    ],
    educations: [
      {
        id: "edu-1",
        institution: "Universitas Indonesia",
        degree: "S1",
        fieldOfStudy: "Ilmu Komputer",
        period: "2019 – 2023",
        gpa: "3.78/4.00",
        highlights: ["Asisten Dosen Struktur Data & Algoritma"],
      },
    ],
    organizations: [
      {
        id: "org-1",
        role: "Ketua Divisi Teknologi",
        organization: "BEM Fakultas Ilmu Komputer",
        period: "2021 – 2022",
        highlights: ["Memimpin 12 anggota mengembangkan portal informasi mahasiswa."],
      },
    ],
    skills: ["TypeScript", "Next.js", "Tailwind CSS", "Playwright"],
    certifications: ["Google UX Design Certificate"],
    ...overrides,
  };
}

describe("cvDocumentSchema", () => {
  it("accepts a complete valid CvDocument", () => {
    const result = cvDocumentSchema.safeParse(buildValidCv());
    expect(result.success).toBe(true);
  });

  it("accepts empty optional URLs for linkedin and portfolio", () => {
    const result = cvDocumentSchema.safeParse(
      buildValidCv({
        contact: {
          email: "raka@example.com",
          phone: "08123456789",
          location: "Bandung",
          linkedin: "",
          portfolio: "",
        },
      })
    );
    expect(result.success).toBe(true);
  });

  it("rejects missing fullName with an Indonesian validation message", () => {
    const result = cvDocumentSchema.safeParse(buildValidCv({ fullName: "   " }));
    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.issues.map((issue) => issue.message);
      expect(messages.some((msg) => /nama lengkap/i.test(msg))).toBe(true);
    }
  });

  it("rejects invalid email format", () => {
    const result = cvDocumentSchema.safeParse(
      buildValidCv({
        contact: {
          email: "bukan-email",
          phone: "08123456789",
          location: "Jakarta",
        },
      })
    );
    expect(result.success).toBe(false);
  });

  it("rejects unsafe javascript: or data: URLs in linkedin and portfolio", () => {
    const jsUrlResult = cvDocumentSchema.safeParse(
      buildValidCv({
        contact: {
          email: "raka@example.com",
          phone: "08123456789",
          location: "Jakarta",
          linkedin: "javascript:alert(1)",
        },
      })
    );
    expect(jsUrlResult.success).toBe(false);

    const dataUrlResult = cvDocumentSchema.safeParse(
      buildValidCv({
        contact: {
          email: "raka@example.com",
          phone: "08123456789",
          location: "Jakarta",
          portfolio: "data:text/html,<script>alert(1)</script>",
        },
      })
    );
    expect(dataUrlResult.success).toBe(false);
  });

  it("accepts valid PNG/JPEG photoDataUrl and rejects SVG or oversized payloads", () => {
    const validPng = cvDocumentSchema.safeParse(
      buildValidCv({
        templateId: "modern-ats",
        photoDataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ",
      })
    );
    expect(validPng.success).toBe(true);

    const svgReject = cvDocumentSchema.safeParse(
      buildValidCv({
        templateId: "modern-ats",
        photoDataUrl: "data:image/svg+xml;base64,PHN2Zz48c2NyaXB0Pjwvc2NyaXB0Pjwvc3ZnPg==",
      })
    );
    expect(svgReject.success).toBe(false);

    const oversized = `data:image/jpeg;base64,${"A".repeat(PHOTO_MAX_DATA_URL_LENGTH + 10)}`;
    const sizeReject = cvDocumentSchema.safeParse(
      buildValidCv({
        templateId: "modern-ats",
        photoDataUrl: oversized,
      })
    );
    expect(sizeReject.success).toBe(false);
  });
});

describe("template helpers & localized section headings", () => {
  it("provides Indonesian and English section headings", () => {
    expect(getSectionLabels("id").experiences).toBe(CV_SECTION_LABELS.id.experiences);
    expect(getSectionLabels("en").experiences).toBe("Work Experience");
  });

  it("renders profile photo only for modern-ats template when photoDataUrl is present", () => {
    const withPhoto = buildValidCv({
      templateId: "harvard",
      photoDataUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    });
    expect(shouldRenderPhoto(withPhoto)).toBe(false);
    expect(shouldRenderPhoto({ ...withPhoto, templateId: "modern-ats" })).toBe(true);
    expect(shouldRenderPhoto({ ...withPhoto, templateId: "modern-ats", photoDataUrl: "" })).toBe(
      false
    );
  });
});

describe("CV starter fixtures", () => {
  it("validates createEmptyCvDraft and all SAMPLE_CV_DRAFTS against cvDocumentSchema", () => {
    expect(cvDocumentSchema.safeParse(createEmptyCvDraft()).success).toBe(true);
    expect(SAMPLE_CV_DRAFTS.length).toBeGreaterThanOrEqual(3);

    for (const sample of SAMPLE_CV_DRAFTS) {
      const parsed = cvDocumentSchema.safeParse(sample);
      expect(parsed.success).toBe(true);
    }
  });
});
