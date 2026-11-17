import { z } from "zod";

/**
 * Maximum character length for a base64 PNG/JPEG profile photo data URL (~400KB binary).
 */
export const PHOTO_MAX_DATA_URL_LENGTH = 560_000;

const PHOTO_DATA_URL_REGEX = /^data:image\/(png|jpeg|jpg);base64,[A-Za-z0-9+/=]+$/;

/**
 * Validates optional HTTP/HTTPS URLs while rejecting dangerous protocols (e.g. javascript:, data:).
 */
const optionalSafeUrlSchema = z
  .string()
  .trim()
  .max(300, "Tautan terlalu panjang (maksimal 300 karakter).")
  .refine((value) => {
    if (value === "") return true;
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }, "Tautan harus berupa URL http:// atau https:// yang valid.")
  .optional();

/**
 * Validates optional raster profile photo encoded as PNG or JPEG base64 data URL.
 */
const optionalPhotoDataUrlSchema = z
  .string()
  .max(PHOTO_MAX_DATA_URL_LENGTH, "Ukuran foto melebihi batas maksimal 400KB.")
  .refine(
    (value) => value === "" || PHOTO_DATA_URL_REGEX.test(value),
    "Format foto harus berupa gambar PNG atau JPEG yang valid."
  )
  .optional();

export const templateIdSchema = z.enum(["harvard", "modern-ats"]);
export const cvLocaleSchema = z.enum(["id", "en"]);

export const cvContactSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi.")
    .max(160, "Email maksimal 160 karakter.")
    .email("Format email tidak valid."),
  phone: z
    .string()
    .trim()
    .min(5, "Nomor telepon minimal 5 karakter.")
    .max(40, "Nomor telepon maksimal 40 karakter."),
  location: z
    .string()
    .trim()
    .min(2, "Lokasi wajib diisi.")
    .max(120, "Lokasi maksimal 120 karakter."),
  linkedin: optionalSafeUrlSchema,
  portfolio: optionalSafeUrlSchema,
});

export const cvExperienceSchema = z.object({
  id: z.string().trim().min(1).max(64),
  role: z
    .string()
    .trim()
    .min(1, "Posisi atau jabatan wajib diisi.")
    .max(120, "Posisi maksimal 120 karakter."),
  company: z
    .string()
    .trim()
    .min(1, "Nama perusahaan wajib diisi.")
    .max(120, "Nama perusahaan maksimal 120 karakter."),
  location: z.string().trim().max(120).optional(),
  period: z
    .string()
    .trim()
    .min(1, "Periode kerja wajib diisi.")
    .max(80, "Periode maksimal 80 karakter."),
  highlights: z
    .array(z.string().trim().min(1, "Poin pencapaian tidak boleh kosong.").max(500))
    .max(12, "Maksimal 12 poin per pengalaman."),
});

export const cvEducationSchema = z.object({
  id: z.string().trim().min(1).max(64),
  institution: z
    .string()
    .trim()
    .min(1, "Nama institusi pendidikan wajib diisi.")
    .max(160, "Nama institusi maksimal 160 karakter."),
  degree: z
    .string()
    .trim()
    .min(1, "Jenjang atau gelar wajib diisi.")
    .max(100, "Jenjang maksimal 100 karakter."),
  fieldOfStudy: z.string().trim().max(120).optional(),
  period: z
    .string()
    .trim()
    .min(1, "Periode pendidikan wajib diisi.")
    .max(80, "Periode maksimal 80 karakter."),
  gpa: z.string().trim().max(32).optional(),
  highlights: z.array(z.string().trim().min(1).max(300)).max(6).optional(),
});

export const cvOrganizationSchema = z.object({
  id: z.string().trim().min(1).max(64),
  role: z
    .string()
    .trim()
    .min(1, "Peran organisasi wajib diisi.")
    .max(120, "Peran maksimal 120 karakter."),
  organization: z
    .string()
    .trim()
    .min(1, "Nama organisasi wajib diisi.")
    .max(160, "Nama organisasi maksimal 160 karakter."),
  period: z
    .string()
    .trim()
    .min(1, "Periode organisasi wajib diisi.")
    .max(80, "Periode maksimal 80 karakter."),
  highlights: z.array(z.string().trim().min(1).max(400)).max(8),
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
  fullName: z
    .string()
    .trim()
    .min(2, "Nama lengkap wajib diisi (minimal 2 karakter).")
    .max(120, "Nama lengkap maksimal 120 karakter."),
  headline: z.string().trim().max(160, "Headline maksimal 160 karakter."),
  photoDataUrl: optionalPhotoDataUrlSchema,
  contact: cvContactSchema,
  summary: z.string().trim().max(2000, "Ringkasan profil maksimal 2000 karakter."),
  experiences: z.array(cvExperienceSchema).max(20),
  educations: z.array(cvEducationSchema).max(10),
  organizations: z.array(cvOrganizationSchema).max(15),
  skills: z.array(z.string().trim().min(1).max(80)).max(40),
  certifications: z.array(z.string().trim().min(1).max(160)).max(20),
});

export type TemplateId = z.infer<typeof templateIdSchema>;
export type CvLocale = z.infer<typeof cvLocaleSchema>;
export type CvContact = z.infer<typeof cvContactSchema>;
export type CvExperience = z.infer<typeof cvExperienceSchema>;
export type CvEducation = z.infer<typeof cvEducationSchema>;
export type CvOrganization = z.infer<typeof cvOrganizationSchema>;
export type CvDocument = z.infer<typeof cvDocumentSchema>;

export interface CvSectionLabels {
  summary: string;
  experiences: string;
  educations: string;
  organizations: string;
  skills: string;
  certifications: string;
  gpaLabel: string;
}

/**
 * Localized section headers rendered inside CV templates while keeping app UI in Bahasa Indonesia.
 */
export const CV_SECTION_LABELS: Record<CvLocale, CvSectionLabels> = {
  id: {
    summary: "Ringkasan Profil",
    experiences: "Pengalaman Kerja",
    educations: "Pendidikan",
    organizations: "Organisasi & Kepemimpinan",
    skills: "Keahlian",
    certifications: "Sertifikasi & Lisensi",
    gpaLabel: "IPK",
  },
  en: {
    summary: "Professional Summary",
    experiences: "Work Experience",
    educations: "Education",
    organizations: "Leadership & Organizations",
    skills: "Skills",
    certifications: "Certifications",
    gpaLabel: "GPA",
  },
};

/**
 * Returns section headings for the selected CV document locale.
 */
export function getSectionLabels(locale: CvLocale): CvSectionLabels {
  return CV_SECTION_LABELS[locale];
}

/**
 * Determines whether a profile photo should be rendered.
 * Harvard ATS strictly omits photos; Modern ATS renders a photo only when provided.
 */
export function shouldRenderPhoto(doc: Pick<CvDocument, "templateId" | "photoDataUrl">): boolean {
  return (
    doc.templateId === "modern-ats" && Boolean(doc.photoDataUrl && doc.photoDataUrl.length > 0)
  );
}
