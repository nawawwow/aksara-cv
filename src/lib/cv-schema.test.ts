import { describe, expect, it } from "vitest";
import {
  CV_SECTION_KEYS,
  CV_SECTION_LABELS,
  cvDocumentSchema,
  getOrderedSectionKeys,
  getSectionLabels,
  hasMeaningfulCvContent,
  isDefaultSectionOrder,
  normalizeLegacyCvInput,
  normalizeSectionOrder,
  sanitizeCvForExport,
  type CvDocument,
} from "./cv-schema";
import { SAMPLE_CV_DRAFTS, createEmptyCvDraft } from "./cv-fixtures";

function buildValidCv(overrides: Partial<CvDocument> = {}): CvDocument {
  return {
    id: "draft-1",
    draftTitle: "CV Software Engineer",
    updatedAt: "2026-11-23T10:00:00.000Z",
    templateId: "harvard",
    cvLocale: "id",
    hiddenSections: [],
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
    projects: [
      {
        id: "proj-1",
        name: "AksaraCV",
        role: "Creator & Full-Stack Engineer",
        context: "Proyek Pribadi",
        period: "2025 – Sekarang",
        highlights: ["Membangun editor CV Harvard langsung di atas lembaran A4 bebas paywall."],
      },
    ],
    educations: [
      {
        id: "edu-1",
        institution: "Universitas Indonesia",
        degree: "S1",
        fieldOfStudy: "Ilmu Komputer",
        location: "Depok",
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
        location: "Depok",
        period: "2021 – 2022",
        highlights: ["Memimpin 12 anggota mengembangkan portal informasi mahasiswa."],
      },
    ],
    skills: ["TypeScript", "Next.js", "Tailwind CSS", "Playwright"],
    certifications: ["Google UX Design Certificate"],
    ...overrides,
  };
}

describe("cvDocumentSchema (Pure Harvard)", () => {
  it("accepts a complete valid Pure Harvard CvDocument including projects", () => {
    const result = cvDocumentSchema.safeParse(buildValidCv());
    expect(result.success).toBe(true);
  });

  it("accepts empty optional URLs and clean bare domain strings for linkedin and portfolio", () => {
    const emptyResult = cvDocumentSchema.safeParse(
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
    expect(emptyResult.success).toBe(true);

    const bareDomainResult = cvDocumentSchema.safeParse(
      buildValidCv({
        contact: {
          email: "raka@example.com",
          phone: "08123456789",
          location: "Bandung",
          linkedin: "linkedin.com/in/rakapratama",
          portfolio: "rakapratama.dev",
        },
      })
    );
    expect(bareDomainResult.success).toBe(true);
  });

  it("rejects invalid email format when non-empty", () => {
    const result = cvDocumentSchema.safeParse(
      buildValidCv({
        contact: {
          email: "bukan-email",
          phone: "08123456789",
          location: "Jakarta",
          linkedin: "",
          portfolio: "",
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
          portfolio: "",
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
          linkedin: "",
          portfolio: "data:text/html,<script>alert(1)</script>",
        },
      })
    );
    expect(dataUrlResult.success).toBe(false);
  });

  it("safely migrates legacy modern-ats and photoDataUrl payloads into Pure Harvard", () => {
    const legacy = {
      ...buildValidCv(),
      templateId: "modern-ats",
      photoDataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==",
    };
    const migrated = normalizeLegacyCvInput(legacy);
    const parsed = cvDocumentSchema.safeParse(migrated);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.templateId).toBe("harvard");
      expect("photoDataUrl" in parsed.data).toBe(false);
    }
  });

  it("strips hidden sections and empty placeholder blocks via sanitizeCvForExport", () => {
    const blank = createEmptyCvDraft({
      fullName: "Ahmad Nawawi",
      hiddenSections: ["projects"],
    });
    const sanitized = sanitizeCvForExport(blank);
    expect(sanitized.experiences).toEqual([]);
    expect(sanitized.projects).toEqual([]);
    expect(sanitized.educations).toEqual([]);
    expect(sanitized.organizations).toEqual([]);
    expect(sanitized.certifications).toEqual([]);
  });

  it("normalizes partial, duplicate, or invalid sectionOrder arrays while preserving valid custom order", () => {
    expect(normalizeSectionOrder(undefined)).toEqual([...CV_SECTION_KEYS]);
    expect(normalizeSectionOrder(["educations", "summary", "educations", "unknown-key"])).toEqual([
      "educations",
      "summary",
      "experiences",
      "projects",
      "organizations",
      "skills",
      "certifications",
    ]);

    const defaultDoc = buildValidCv();
    expect(isDefaultSectionOrder(defaultDoc)).toBe(true);
    expect(getOrderedSectionKeys(defaultDoc)).toEqual([...CV_SECTION_KEYS]);

    const customDoc = buildValidCv({
      sectionOrder: [
        "educations",
        "summary",
        "experiences",
        "projects",
        "organizations",
        "skills",
        "certifications",
      ],
    });
    expect(isDefaultSectionOrder(customDoc)).toBe(false);
    expect(sanitizeCvForExport(customDoc).sectionOrder?.[0]).toBe("educations");
  });

  it("detects whether a CV has meaningful user content including inside hidden sections", () => {
    const empty = createEmptyCvDraft();
    expect(hasMeaningfulCvContent(empty)).toBe(false);

    expect(hasMeaningfulCvContent(createEmptyCvDraft({ fullName: "Anisa" }))).toBe(true);
    expect(
      hasMeaningfulCvContent(
        createEmptyCvDraft({
          hiddenSections: ["summary"],
          summary: "Ringkasan yang sedang disembunyikan",
        })
      )
    ).toBe(true);
  });
});

describe("localized Pure Harvard section headings & starter fixtures", () => {
  it("provides Indonesian and English headings for all 7 Harvard sections", () => {
    expect(getSectionLabels("id").experiences).toBe(CV_SECTION_LABELS.id.experiences);
    expect(getSectionLabels("id").projects).toBe("Proyek");
    expect(getSectionLabels("en").experiences).toBe("Work Experience");
    expect(getSectionLabels("en").projects).toBe("Projects");
  });

  it("validates createEmptyCvDraft and all SAMPLE_CV_DRAFTS against cvDocumentSchema", () => {
    const empty = createEmptyCvDraft();
    expect(cvDocumentSchema.safeParse(empty).success).toBe(true);
    expect(empty.templateId).toBe("harvard");
    expect(empty.experiences.length).toBe(1);
    expect(empty.projects.length).toBe(1);

    expect(SAMPLE_CV_DRAFTS.length).toBeGreaterThanOrEqual(3);
    for (const sample of SAMPLE_CV_DRAFTS) {
      const parsed = cvDocumentSchema.safeParse(sample);
      expect(parsed.success).toBe(true);
      expect(sample.templateId).toBe("harvard");
    }
  });
});
