import { z } from "zod";

/**
 * Validates optional HTTP/HTTPS URLs while rejecting dangerous protocols (e.g. javascript:, data:).
 * Also accepts clean bare host/path strings (e.g. "linkedin.com/in/nama") and normalizes them safely.
 */
const optionalSafeUrlSchema = z
  .string()
  .trim()
  .max(300, "Tautan terlalu panjang (maksimal 300 karakter).")
  .refine((value) => {
    if (value === "") return true;
    const lower = value.toLowerCase();
    if (
      lower.startsWith("javascript:") ||
      lower.startsWith("data:") ||
      lower.startsWith("vbscript:")
    ) {
      return false;
    }
    try {
      const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
      const parsed = new URL(candidate);
      return (
        (parsed.protocol === "https:" || parsed.protocol === "http:") &&
        parsed.hostname.includes(".")
      );
    } catch {
      return false;
    }
  }, "Tautan harus berupa alamat web yang valid (mis. https://linkedin.com/in/nama).")
  .optional()
  .default("");

export const templateIdSchema = z.literal("harvard");
export const cvLocaleSchema = z.enum(["id", "en"]);
export const DEFAULT_CV_LOCALE = "en" as const;

export const CV_SECTION_KEYS = [
  "summary",
  "experiences",
  "projects",
  "educations",
  "organizations",
  "skills",
  "certifications",
] as const;

export const cvSectionKeySchema = z.enum(CV_SECTION_KEYS);

export const cvContactSchema = z.object({
  email: z
    .string()
    .trim()
    .max(160, "Email maksimal 160 karakter.")
    .refine(
      (value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
      "Format email tidak valid."
    ),
  phone: z.string().trim().max(40, "Nomor telepon maksimal 40 karakter."),
  location: z.string().trim().max(120, "Lokasi maksimal 120 karakter."),
  linkedin: optionalSafeUrlSchema,
  portfolio: optionalSafeUrlSchema,
});

export const cvExperienceSchema = z.object({
  id: z.string().trim().min(1).max(64),
  role: z.string().trim().max(120, "Posisi maksimal 120 karakter."),
  company: z.string().trim().max(120, "Nama perusahaan maksimal 120 karakter."),
  location: z.string().trim().max(120).optional().default(""),
  period: z.string().trim().max(80, "Periode maksimal 80 karakter."),
  highlights: z.array(z.string().max(500)).max(12, "Maksimal 12 poin per pengalaman."),
});

export const cvProjectSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().max(140, "Nama proyek maksimal 140 karakter."),
  role: z.string().trim().max(120, "Peran proyek maksimal 120 karakter."),
  context: z
    .string()
    .trim()
    .max(100, "Konteks proyek maksimal 100 karakter.")
    .optional()
    .default(""),
  period: z.string().trim().max(80, "Periode maksimal 80 karakter."),
  highlights: z.array(z.string().max(500)).max(8, "Maksimal 8 poin per proyek."),
});

export const cvEducationSchema = z.object({
  id: z.string().trim().min(1).max(64),
  institution: z.string().trim().max(160, "Nama institusi maksimal 160 karakter."),
  degree: z.string().trim().max(100, "Jenjang maksimal 100 karakter."),
  fieldOfStudy: z.string().trim().max(120).optional().default(""),
  location: z.string().trim().max(120).optional().default(""),
  period: z.string().trim().max(80, "Periode maksimal 80 karakter."),
  gpa: z.string().trim().max(32).optional().default(""),
  highlights: z.array(z.string().max(300)).max(6).optional().default([]),
});

export const cvOrganizationSchema = z.object({
  id: z.string().trim().min(1).max(64),
  role: z.string().trim().max(120, "Peran maksimal 120 karakter."),
  organization: z.string().trim().max(160, "Nama organisasi maksimal 160 karakter."),
  location: z.string().trim().max(120).optional().default(""),
  period: z.string().trim().max(80, "Periode maksimal 80 karakter."),
  highlights: z.array(z.string().max(400)).max(8),
});

export const cvDocumentSchema = z.object({
  id: z.string().trim().min(1).max(64),
  draftTitle: z
    .string()
    .trim()
    .min(1, "Judul draf wajib diisi.")
    .max(100, "Judul draf maksimal 100 karakter."),
  updatedAt: z.string().trim().min(1).max(64),
  templateId: templateIdSchema,
  cvLocale: cvLocaleSchema,
  hiddenSections: z.array(cvSectionKeySchema).max(7).optional().default([]),
  sectionOrder: z.array(cvSectionKeySchema).max(7).optional(),
  fullName: z.string().trim().max(120, "Nama lengkap maksimal 120 karakter."),
  headline: z.string().trim().max(160, "Headline maksimal 160 karakter."),
  contact: cvContactSchema,
  summary: z.string().max(2000, "Ringkasan profil maksimal 2000 karakter."),
  experiences: z.array(cvExperienceSchema).max(20),
  projects: z.array(cvProjectSchema).max(15).optional().default([]),
  educations: z.array(cvEducationSchema).max(10),
  organizations: z.array(cvOrganizationSchema).max(15),
  skills: z.array(z.string().trim().min(1).max(80)).max(40),
  certifications: z.array(z.string().max(160)).max(20),
});

export type TemplateId = z.infer<typeof templateIdSchema>;
export type CvLocale = z.infer<typeof cvLocaleSchema>;
export type CvSectionKey = z.infer<typeof cvSectionKeySchema>;
export type CvContact = z.infer<typeof cvContactSchema>;
export type CvExperience = z.infer<typeof cvExperienceSchema>;
export type CvProject = z.infer<typeof cvProjectSchema>;
export type CvEducation = z.infer<typeof cvEducationSchema>;
export type CvOrganization = z.infer<typeof cvOrganizationSchema>;
export type CvDocument = z.infer<typeof cvDocumentSchema>;

export interface CvSectionLabels {
  summary: string;
  experiences: string;
  projects: string;
  educations: string;
  organizations: string;
  skills: string;
  certifications: string;
  gpaLabel: string;
}

/**
 * Localized section headers rendered inside the Pure Harvard CV document.
 */
export const CV_SECTION_LABELS: Record<CvLocale, CvSectionLabels> = {
  id: {
    summary: "Ringkasan Profil",
    experiences: "Pengalaman Kerja",
    projects: "Proyek",
    educations: "Pendidikan",
    organizations: "Organisasi & Kepemimpinan",
    skills: "Keahlian",
    certifications: "Sertifikasi & Lisensi",
    gpaLabel: "IPK",
  },
  en: {
    summary: "Professional Summary",
    experiences: "Work Experience",
    projects: "Projects",
    educations: "Education",
    organizations: "Leadership & Organizations",
    skills: "Skills",
    certifications: "Certifications",
    gpaLabel: "GPA",
  },
};

export function getSectionLabels(locale: CvLocale): CvSectionLabels {
  return CV_SECTION_LABELS[locale];
}

export function isSectionVisible(
  doc: Pick<CvDocument, "hiddenSections">,
  section: CvSectionKey
): boolean {
  return !(doc.hiddenSections ?? []).includes(section);
}

/**
 * Normalizes a custom section order array so all 7 Pure Harvard sections appear exactly once.
 * Missing sections are appended in their canonical default order.
 */
export function normalizeSectionOrder(order?: readonly unknown[]): CvSectionKey[] {
  const validSet = new Set<string>(CV_SECTION_KEYS);
  const seen = new Set<CvSectionKey>();
  const normalized: CvSectionKey[] = [];

  if (Array.isArray(order)) {
    for (const item of order) {
      if (typeof item === "string" && validSet.has(item)) {
        const key = item as CvSectionKey;
        if (!seen.has(key)) {
          seen.add(key);
          normalized.push(key);
        }
      }
    }
  }

  for (const key of CV_SECTION_KEYS) {
    if (!seen.has(key)) {
      normalized.push(key);
    }
  }

  return normalized;
}

/**
 * Returns the complete, deduplicated ordered list of all 7 CV sections for a document.
 */
export function getOrderedSectionKeys(doc: Pick<CvDocument, "sectionOrder">): CvSectionKey[] {
  return normalizeSectionOrder(doc.sectionOrder);
}

/**
 * Checks whether a document currently uses the canonical default section ordering.
 */
export function isDefaultSectionOrder(doc: Pick<CvDocument, "sectionOrder">): boolean {
  const current = getOrderedSectionKeys(doc);
  return CV_SECTION_KEYS.every((key, index) => current[index] === key);
}

/**
 * Normalizes a safe URL string into an absolute https:// href for anchor tags.
 */
export function toSafeHref(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:")
  ) {
    return null;
  }
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (!parsed.hostname.includes(".")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function hasExperienceContent(exp: CvExperience): boolean {
  return Boolean(
    exp.role.trim() ||
    exp.company.trim() ||
    (exp.location ?? "").trim() ||
    exp.period.trim() ||
    exp.highlights.some((h) => h.trim().length > 0)
  );
}

export function hasProjectContent(proj: CvProject): boolean {
  return Boolean(
    proj.name.trim() ||
    proj.role.trim() ||
    (proj.context ?? "").trim() ||
    proj.period.trim() ||
    proj.highlights.some((h) => h.trim().length > 0)
  );
}

export function hasEducationContent(edu: CvEducation): boolean {
  return Boolean(
    edu.institution.trim() ||
    edu.degree.trim() ||
    (edu.fieldOfStudy ?? "").trim() ||
    (edu.location ?? "").trim() ||
    edu.period.trim() ||
    (edu.gpa ?? "").trim() ||
    (edu.highlights ?? []).some((h) => h.trim().length > 0)
  );
}

export function hasOrganizationContent(org: CvOrganization): boolean {
  return Boolean(
    org.role.trim() ||
    org.organization.trim() ||
    (org.location ?? "").trim() ||
    org.period.trim() ||
    org.highlights.some((h) => h.trim().length > 0)
  );
}

/**
 * Strips hidden sections and empty placeholder blocks/bullets for clean DOCX export and ATS scoring.
 */
export function sanitizeCvForExport(doc: CvDocument): CvDocument {
  const hidden = new Set(doc.hiddenSections ?? []);
  return {
    ...doc,
    templateId: "harvard",
    sectionOrder: getOrderedSectionKeys(doc),
    fullName: doc.fullName.trim(),
    headline: doc.headline.trim(),
    summary: hidden.has("summary") ? "" : doc.summary.trim(),
    experiences: hidden.has("experiences")
      ? []
      : doc.experiences
          .map((exp) => ({
            ...exp,
            role: exp.role.trim(),
            company: exp.company.trim(),
            location: (exp.location ?? "").trim(),
            period: exp.period.trim(),
            highlights: exp.highlights.map((h) => h.trim()).filter(Boolean),
          }))
          .filter(hasExperienceContent),
    projects: hidden.has("projects")
      ? []
      : (doc.projects ?? [])
          .map((proj) => ({
            ...proj,
            name: proj.name.trim(),
            role: proj.role.trim(),
            context: (proj.context ?? "").trim(),
            period: proj.period.trim(),
            highlights: proj.highlights.map((h) => h.trim()).filter(Boolean),
          }))
          .filter(hasProjectContent),
    educations: hidden.has("educations")
      ? []
      : doc.educations
          .map((edu) => ({
            ...edu,
            institution: edu.institution.trim(),
            degree: edu.degree.trim(),
            fieldOfStudy: (edu.fieldOfStudy ?? "").trim(),
            location: (edu.location ?? "").trim(),
            period: edu.period.trim(),
            gpa: (edu.gpa ?? "").trim(),
            highlights: (edu.highlights ?? []).map((h) => h.trim()).filter(Boolean),
          }))
          .filter(hasEducationContent),
    organizations: hidden.has("organizations")
      ? []
      : doc.organizations
          .map((org) => ({
            ...org,
            role: org.role.trim(),
            organization: org.organization.trim(),
            location: (org.location ?? "").trim(),
            period: org.period.trim(),
            highlights: org.highlights.map((h) => h.trim()).filter(Boolean),
          }))
          .filter(hasOrganizationContent),
    skills: hidden.has("skills") ? [] : doc.skills.map((skill) => skill.trim()).filter(Boolean),
    certifications: hidden.has("certifications")
      ? []
      : doc.certifications.map((cert) => cert.trim()).filter(Boolean),
  };
}

/**
 * Returns true if the CV document contains any user-entered content across header,
 * contact details, or any of the 7 Pure Harvard sections (even when hidden).
 */
export function hasMeaningfulCvContent(doc: CvDocument): boolean {
  const sanitized = sanitizeCvForExport({ ...doc, hiddenSections: [] });
  return Boolean(
    sanitized.fullName ||
    sanitized.headline ||
    sanitized.summary ||
    sanitized.contact.email ||
    sanitized.contact.phone ||
    sanitized.contact.location ||
    sanitized.contact.linkedin ||
    sanitized.contact.portfolio ||
    sanitized.experiences.length > 0 ||
    sanitized.projects.length > 0 ||
    sanitized.educations.length > 0 ||
    sanitized.organizations.length > 0 ||
    sanitized.skills.length > 0 ||
    sanitized.certifications.length > 0
  );
}

/**
 * Safely migrates legacy AksaraCV JSON/IndexedDB drafts (including removed modern-ats & photoDataUrl fields)
 * into the current Pure Harvard schema without throwing.
 */
export function normalizeLegacyCvInput(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const record = { ...(raw as Record<string, unknown>) };

  // Coerce any legacy templateId (e.g. "modern-ats") to Pure Harvard
  record.templateId = "harvard";

  // Drop deprecated photo field from legacy drafts
  delete record.photoDataUrl;

  if (!Array.isArray(record.projects)) {
    record.projects = [];
  }
  if (!Array.isArray(record.hiddenSections)) {
    record.hiddenSections = [];
  }
  if (Array.isArray(record.sectionOrder)) {
    record.sectionOrder = normalizeSectionOrder(record.sectionOrder);
  } else {
    delete record.sectionOrder;
  }
  if (typeof record.draftTitle !== "string" || !record.draftTitle.trim()) {
    record.draftTitle = "Draf CV Harvard";
  }

  return record;
}
