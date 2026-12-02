import { z } from "zod";
import {
  cvDocumentSchema,
  cvLocaleSchema,
  hasEducationContent,
  hasExperienceContent,
  hasOrganizationContent,
  hasProjectContent,
  normalizeLegacyCvInput,
  type CvDocument,
  type CvLocale,
} from "./cv-schema";
import { normalizePdfText } from "./pdf-text";

export const MAX_TRANSLATE_BODY_BYTES = 256 * 1024;

/**
 * Permissive contact schema for in-progress CV drafts during translation so mid-edit
 * contact inputs (e.g. a partially typed email or URL) are preserved verbatim without
 * causing HTTP 400 rejections, while still blocking dangerous URI schemes.
 */
const safeDraftStringSchema = (maxLen: number) =>
  z
    .string()
    .max(maxLen)
    .transform((value) => {
      const trimmed = value.trim();
      const lower = trimmed.toLowerCase();
      if (
        lower.startsWith("javascript:") ||
        lower.startsWith("data:") ||
        lower.startsWith("vbscript:")
      ) {
        return "";
      }
      return trimmed;
    });

const permissiveContactSchema = z.object({
  email: safeDraftStringSchema(160),
  phone: z.string().trim().max(40),
  location: z.string().trim().max(120),
  linkedin: safeDraftStringSchema(300).optional().default(""),
  portfolio: safeDraftStringSchema(300).optional().default(""),
});

export const translatableCvDocumentSchema = cvDocumentSchema.extend({
  contact: permissiveContactSchema,
});

export const translateCvRequestSchema = z.object({
  document: z.preprocess((raw) => normalizeLegacyCvInput(raw), translatableCvDocumentSchema),
  targetLocale: cvLocaleSchema,
  currentPageCount: z.number().int().min(1).max(10).optional(),
});

export const translatedExperienceSchema = z.object({
  id: z.string().trim().max(64),
  role: z.string().trim().max(120),
  location: z.string().trim().max(120),
  period: z.string().trim().max(80),
  highlights: z.array(z.string().max(500)).max(12),
});

export const translatedProjectSchema = z.object({
  id: z.string().trim().max(64),
  name: z.string().trim().max(140),
  role: z.string().trim().max(120),
  context: z.string().trim().max(100),
  period: z.string().trim().max(80),
  highlights: z.array(z.string().max(500)).max(8),
});

export const translatedEducationSchema = z.object({
  id: z.string().trim().max(64),
  degree: z.string().trim().max(100),
  fieldOfStudy: z.string().trim().max(120),
  location: z.string().trim().max(120),
  period: z.string().trim().max(80),
  highlights: z.array(z.string().max(300)).max(6),
});

export const translatedOrganizationSchema = z.object({
  id: z.string().trim().max(64),
  organization: z.string().trim().max(160),
  role: z.string().trim().max(120),
  location: z.string().trim().max(120),
  period: z.string().trim().max(80),
  highlights: z.array(z.string().max(400)).max(8),
});

export const translatedCvPayloadSchema = z.object({
  headline: z.string().trim().max(160),
  contactLocation: z.string().trim().max(120),
  summary: z.string().trim().max(2000),
  experiences: z.array(translatedExperienceSchema).max(20),
  projects: z.array(translatedProjectSchema).max(15),
  educations: z.array(translatedEducationSchema).max(10),
  organizations: z.array(translatedOrganizationSchema).max(15),
  skills: z.array(z.string().trim().max(80)).max(40),
  certifications: z.array(z.string().trim().max(160)).max(20),
});

export const translateCvApiResponseSchema = z.object({
  document: translatableCvDocumentSchema,
  targetLocale: cvLocaleSchema,
});

export type TranslateCvRequest = z.infer<typeof translateCvRequestSchema>;
export type TranslatedCvPayload = z.infer<typeof translatedCvPayloadSchema>;
export type TranslateCvApiResponse = z.infer<typeof translateCvApiResponseSchema>;

export interface TranslatableCvSourcePayload {
  headline: string;
  contactLocation: string;
  summary: string;
  experiences: Array<{
    id: string;
    companyReadOnly: string;
    role: string;
    location: string;
    period: string;
    highlights: string[];
  }>;
  projects: Array<{
    id: string;
    name: string;
    role: string;
    context: string;
    period: string;
    highlights: string[];
  }>;
  educations: Array<{
    id: string;
    institutionReadOnly: string;
    degree: string;
    fieldOfStudy: string;
    location: string;
    period: string;
    highlights: string[];
  }>;
  organizations: Array<{
    id: string;
    organization: string;
    role: string;
    location: string;
    period: string;
    highlights: string[];
  }>;
  skills: string[];
  certifications: string[];
}

/**
 * Extracts only meaningful translatable fields from a CvDocument while withholding
 * sensitive contact data (email, phone, URLs), fullName, GPA, and empty placeholder
 * scaffold blocks so the model cannot fabricate or mutate protected fields.
 */
export function extractTranslatablePayload(doc: CvDocument): TranslatableCvSourcePayload {
  return {
    headline: doc.headline.trim(),
    contactLocation: doc.contact.location.trim(),
    summary: doc.summary.trim(),
    experiences: doc.experiences.filter(hasExperienceContent).map((exp) => ({
      id: exp.id,
      companyReadOnly: exp.company.trim(),
      role: exp.role.trim(),
      location: (exp.location ?? "").trim(),
      period: exp.period.trim(),
      highlights: exp.highlights.map((h) => h.trim()).filter(Boolean),
    })),
    projects: (doc.projects ?? []).filter(hasProjectContent).map((proj) => ({
      id: proj.id,
      name: proj.name.trim(),
      role: proj.role.trim(),
      context: (proj.context ?? "").trim(),
      period: proj.period.trim(),
      highlights: proj.highlights.map((h) => h.trim()).filter(Boolean),
    })),
    educations: doc.educations.filter(hasEducationContent).map((edu) => ({
      id: edu.id,
      institutionReadOnly: edu.institution.trim(),
      degree: edu.degree.trim(),
      fieldOfStudy: (edu.fieldOfStudy ?? "").trim(),
      location: (edu.location ?? "").trim(),
      period: edu.period.trim(),
      highlights: (edu.highlights ?? []).map((h) => h.trim()).filter(Boolean),
    })),
    organizations: doc.organizations.filter(hasOrganizationContent).map((org) => ({
      id: org.id,
      organization: org.organization.trim(),
      role: org.role.trim(),
      location: (org.location ?? "").trim(),
      period: org.period.trim(),
      highlights: org.highlights.map((h) => h.trim()).filter(Boolean),
    })),
    skills: doc.skills.map((s) => s.trim()).filter(Boolean),
    certifications: doc.certifications.map((c) => c.trim()).filter(Boolean),
  };
}

function preferTranslated(original: string, candidate: string | undefined, maxLen: number): string {
  const origTrimmed = original.trim();
  if (!origTrimmed) return original;
  const cleaned = normalizePdfText(candidate ?? "")
    .trim()
    .slice(0, maxLen);
  return cleaned || original;
}

function cleanBullet(value: string, maxLen: number): string {
  return normalizePdfText(value)
    .replace(/^[\s•●▪◦\-–—*]+/, "")
    .trim()
    .slice(0, maxLen);
}

function mergeHighlights(
  originalHighlights: string[],
  translatedHighlights: string[] | undefined,
  maxLen: number
): string[] {
  const nonEmptyOriginalCount = originalHighlights.filter((h) => h.trim().length > 0).length;
  if (nonEmptyOriginalCount === 0) {
    return originalHighlights;
  }

  const cleanedTranslated = (translatedHighlights ?? [])
    .map((h) => cleanBullet(h, maxLen))
    .filter(Boolean);

  if (cleanedTranslated.length === 0) {
    return originalHighlights;
  }

  // If counts match 1:1 with non-empty originals, substitute cleanly in place
  let cursor = 0;
  if (cleanedTranslated.length === nonEmptyOriginalCount) {
    return originalHighlights.map((orig) => {
      if (!orig.trim()) return orig;
      const next = cleanedTranslated[cursor] ?? orig;
      cursor += 1;
      return next;
    });
  }

  return cleanedTranslated;
}

/**
 * Deterministically merges translated text fields back into the original CvDocument.
 * Strictly preserves identity, structure, order, hiddenSections, fullName, contact
 * channels (email/phone/linkedin/portfolio), company names, institution names, GPA,
 * and empty placeholder blocks.
 */
export function mergeTranslatedFieldsIntoCv(
  original: CvDocument,
  translated: TranslatedCvPayload,
  targetLocale: CvLocale
): CvDocument {
  const expMap = new Map(translated.experiences.map((item) => [item.id, item]));
  const projMap = new Map(translated.projects.map((item) => [item.id, item]));
  const eduMap = new Map(translated.educations.map((item) => [item.id, item]));
  const orgMap = new Map(translated.organizations.map((item) => [item.id, item]));

  let populatedExpIdx = 0;
  const experiences = original.experiences.map((exp) => {
    if (!hasExperienceContent(exp)) return exp;
    const match = expMap.get(exp.id) ?? translated.experiences[populatedExpIdx];
    populatedExpIdx += 1;
    if (!match) return exp;
    return {
      ...exp,
      // Company name is strictly preserved verbatim
      company: exp.company,
      role: preferTranslated(exp.role, match.role, 120),
      location: preferTranslated(exp.location ?? "", match.location, 120),
      period: preferTranslated(exp.period, match.period, 80),
      highlights: mergeHighlights(exp.highlights, match.highlights, 500),
    };
  });

  let populatedProjIdx = 0;
  const projects = (original.projects ?? []).map((proj) => {
    if (!hasProjectContent(proj)) return proj;
    const match = projMap.get(proj.id) ?? translated.projects[populatedProjIdx];
    populatedProjIdx += 1;
    if (!match) return proj;
    return {
      ...proj,
      name: preferTranslated(proj.name, match.name, 140),
      role: preferTranslated(proj.role, match.role, 120),
      context: preferTranslated(proj.context ?? "", match.context, 100),
      period: preferTranslated(proj.period, match.period, 80),
      highlights: mergeHighlights(proj.highlights, match.highlights, 500),
    };
  });

  let populatedEduIdx = 0;
  const educations = original.educations.map((edu) => {
    if (!hasEducationContent(edu)) return edu;
    const match = eduMap.get(edu.id) ?? translated.educations[populatedEduIdx];
    populatedEduIdx += 1;
    if (!match) return edu;
    return {
      ...edu,
      // Institution name & GPA are strictly preserved verbatim
      institution: edu.institution,
      gpa: edu.gpa,
      degree: preferTranslated(edu.degree, match.degree, 100),
      fieldOfStudy: preferTranslated(edu.fieldOfStudy ?? "", match.fieldOfStudy, 120),
      location: preferTranslated(edu.location ?? "", match.location, 120),
      period: preferTranslated(edu.period, match.period, 80),
      highlights: mergeHighlights(edu.highlights ?? [], match.highlights, 300),
    };
  });

  let populatedOrgIdx = 0;
  const organizations = original.organizations.map((org) => {
    if (!hasOrganizationContent(org)) return org;
    const match = orgMap.get(org.id) ?? translated.organizations[populatedOrgIdx];
    populatedOrgIdx += 1;
    if (!match) return org;
    return {
      ...org,
      organization: preferTranslated(org.organization, match.organization, 160),
      role: preferTranslated(org.role, match.role, 120),
      location: preferTranslated(org.location ?? "", match.location, 120),
      period: preferTranslated(org.period, match.period, 80),
      highlights: mergeHighlights(org.highlights, match.highlights, 400),
    };
  });

  const originalNonEmptySkills = original.skills.filter((s) => s.trim().length > 0);
  const translatedSkills = translated.skills
    .map((s) => normalizePdfText(s).trim().slice(0, 80))
    .filter(Boolean);
  const skills =
    originalNonEmptySkills.length === 0
      ? original.skills
      : translatedSkills.length > 0
        ? translatedSkills.slice(0, 40)
        : original.skills;

  const originalNonEmptyCerts = original.certifications.filter((c) => c.trim().length > 0);
  const translatedCerts = translated.certifications
    .map((c) => normalizePdfText(c).trim().slice(0, 160))
    .filter(Boolean);
  const certifications =
    originalNonEmptyCerts.length === 0
      ? original.certifications
      : translatedCerts.length > 0
        ? translatedCerts.slice(0, 20)
        : original.certifications;

  return {
    ...original,
    templateId: "harvard",
    cvLocale: targetLocale,
    updatedAt: new Date().toISOString(),
    // Strictly preserve fullName and all contact channels except translatable location
    fullName: original.fullName,
    headline: preferTranslated(original.headline, translated.headline, 160),
    contact: {
      ...original.contact,
      location: preferTranslated(original.contact.location, translated.contactLocation, 120),
    },
    summary: preferTranslated(original.summary, translated.summary, 2000),
    experiences,
    projects,
    educations,
    organizations,
    skills,
    certifications,
  };
}
