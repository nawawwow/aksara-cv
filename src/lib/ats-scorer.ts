import { sanitizeCvForExport, type CvDocument } from "./cv-schema";

export type AtsSeverity = "pass" | "warn" | "error";

/**
 * Shared deterministic score-to-status mapping used across navbar badges,
 * ATS drawer, AI interview finalize card, and PDF/DOCX import preview.
 */
export function getAtsScoreVariant(score: number): AtsSeverity {
  if (score >= 80) return "pass";
  if (score >= 60) return "warn";
  return "error";
}

export interface AtsWarning {
  id: string;
  severity: AtsSeverity;
  message: string;
}

export interface AtsBreakdown {
  completeness: number;
  impactMetrics: number;
  actionVerbs: number;
  keywordMatch: number;
  formatting: number;
}

export interface AtsEvaluationResult {
  score: number;
  breakdown: AtsBreakdown;
  matchedKeywords: string[];
  missingKeywords: string[];
  warnings: AtsWarning[];
}

export const INDONESIAN_ACTION_VERBS = [
  "memimpin",
  "mengembangkan",
  "meningkatkan",
  "merancang",
  "memangkas",
  "mengelola",
  "menyusun",
  "menganalisis",
  "mengoptimalkan",
  "mengurangi",
  "membangun",
  "mengkoordinasikan",
  "mengoordinasikan",
  "mengimplementasikan",
  "mengintegrasikan",
  "menerapkan",
  "mengarsiteki",
  "memigrasikan",
  "menguji",
  "memodernisasi",
  "mendokumentasikan",
  "meluncurkan",
  "mengotomatiskan",
  "mempercepat",
  "menginisiasi",
  "mencapai",
  "mengevaluasi",
  "menyelesaikan",
] as const;

export const ENGLISH_ACTION_VERBS = [
  "led",
  "developed",
  "increased",
  "designed",
  "reduced",
  "managed",
  "built",
  "optimized",
  "analyzed",
  "delivered",
  "implemented",
  "integrated",
  "engineered",
  "deployed",
  "migrated",
  "streamlined",
  "spearheaded",
  "refactored",
  "established",
  "launched",
  "automated",
  "accelerated",
  "initiated",
  "achieved",
  "improved",
  "created",
  "architected",
  "coordinated",
] as const;

const STOPWORDS = new Set([
  "dan",
  "atau",
  "yang",
  "di",
  "ke",
  "dari",
  "untuk",
  "dengan",
  "pada",
  "dalam",
  "sebagai",
  "oleh",
  "agar",
  "serta",
  "adalah",
  "ini",
  "itu",
  "akan",
  "dapat",
  "bisa",
  "harus",
  "wajib",
  "dibutuhkan",
  "membutuhkan",
  "dicari",
  "menguasai",
  "memahami",
  "memiliki",
  "pengalaman",
  "minimal",
  "tahun",
  "bidang",
  "membangun",
  "bekerja",
  "tim",
  "secara",
  "baik",
  "kuat",
  "nilai",
  "tambah",
  "kualifikasi",
  "tanggung",
  "jawab",
  "the",
  "and",
  "or",
  "for",
  "with",
  "from",
  "that",
  "this",
  "are",
  "you",
  "will",
  "have",
  "has",
  "experience",
  "required",
  "preferred",
  "looking",
  "strong",
  "skills",
  "using",
  "into",
  "able",
  "work",
  "team",
  "years",
  "role",
]);

const METRIC_REGEX =
  /(\d+([.,]\d+)?\s*(%|persen|x|kali|ribu|juta|miliar|tahun|bulan|minggu|hari|ms|fps|\+)?|rp\s*\d+|\$\s*\d+)/gi;
const EMAIL_REGEX = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_REGEX = /(?:\+62|62|0)[\s-]?\d[\d\s-]{6,14}\d/;

/**
 * Extracts normalized, deduplicated domain/technical keywords from a job description.
 */
export function extractKeywordsFromJobDescription(jobDescription: string): string[] {
  const trimmed = jobDescription.trim();
  if (!trimmed) return [];

  const rawTokens = trimmed.split(/[\s,;/|()[\]{}]+/);
  const seen = new Set<string>();
  const keywords: string[] = [];

  for (const token of rawTokens) {
    const cleaned = token.replace(/^[.,:;!?'"`]+|[.,:;!?'"`]+$/g, "");
    if (cleaned.length < 2) continue;

    const lower = cleaned.toLowerCase();
    if (STOPWORDS.has(lower)) continue;
    if (/^\d+$/.test(lower)) continue;

    if (!seen.has(lower)) {
      seen.add(lower);
      keywords.push(cleaned);
    }
  }

  return keywords.slice(0, 30);
}

function flattenCvToText(doc: CvDocument): string {
  const parts: string[] = [
    doc.fullName,
    doc.headline,
    doc.contact.email,
    doc.contact.phone,
    doc.contact.location,
    doc.summary,
    ...doc.skills,
    ...doc.certifications,
  ];

  for (const exp of doc.experiences) {
    parts.push(exp.role, exp.company, exp.location ?? "", exp.period, ...exp.highlights);
  }
  for (const proj of doc.projects ?? []) {
    parts.push(proj.name, proj.role, proj.context ?? "", proj.period, ...proj.highlights);
  }
  for (const edu of doc.educations) {
    parts.push(
      edu.institution,
      edu.degree,
      edu.fieldOfStudy ?? "",
      edu.location ?? "",
      edu.period,
      edu.gpa ?? "",
      ...(edu.highlights ?? [])
    );
  }
  for (const org of doc.organizations) {
    parts.push(org.role, org.organization, org.location ?? "", org.period, ...org.highlights);
  }

  return parts.filter(Boolean).join("\n");
}

function extractHighlightLines(doc: CvDocument): string[] {
  const lines: string[] = [];
  for (const exp of doc.experiences) {
    lines.push(...exp.highlights);
  }
  for (const proj of doc.projects ?? []) {
    lines.push(...proj.highlights);
  }
  for (const org of doc.organizations) {
    lines.push(...org.highlights);
  }
  return lines.map((line) => line.trim()).filter(Boolean);
}

function extractLinesFromRawText(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*]\s*/, "").trim())
    .filter((line) => line.length >= 12);
}

function scoreActionVerbs(
  lines: string[],
  fullTextLower: string,
  allowFullTextFallback: boolean
): number {
  const allVerbs: readonly string[] = [...INDONESIAN_ACTION_VERBS, ...ENGLISH_ACTION_VERBS];
  if (lines.length > 0) {
    let matchedLines = 0;
    for (const line of lines) {
      const lower = line.toLowerCase();
      if (
        allVerbs.some((verb) => lower.startsWith(verb) || new RegExp(`\\b${verb}\\b`).test(lower))
      ) {
        matchedLines += 1;
      }
    }
    const ratio = matchedLines / lines.length;
    return Math.min(15, Math.round(ratio * 15));
  }

  if (!allowFullTextFallback) return 0;

  const hits = allVerbs.filter((verb) => new RegExp(`\\b${verb}\\b`).test(fullTextLower)).length;
  return Math.min(15, hits * 3);
}

function stripNonMetricNumbers(text: string): string {
  return text
    .replace(PHONE_REGEX, "")
    .replace(EMAIL_REGEX, "")
    .replace(/\b(?:19|20)\d{2}\s*[-–]\s*(?:(?:19|20)\d{2}|sekarang|present)\b/gi, "");
}

function scoreImpactMetrics(
  lines: string[],
  fullText: string,
  allowFullTextFallback: boolean
): number {
  if (lines.length > 0) {
    let metricLines = 0;
    for (const line of lines) {
      const cleaned = stripNonMetricNumbers(line);
      if (METRIC_REGEX.test(cleaned)) {
        metricLines += 1;
      }
      METRIC_REGEX.lastIndex = 0;
    }
    if (metricLines === 0) return 0;
    const ratio = metricLines / lines.length;
    return Math.min(20, Math.max(8, Math.round(ratio * 24)));
  }

  if (!allowFullTextFallback) return 0;

  const sanitized = stripNonMetricNumbers(fullText);
  const matches = sanitized.match(METRIC_REGEX);
  METRIC_REGEX.lastIndex = 0;
  if (!matches || matches.length === 0) return 0;
  return Math.min(20, matches.length * 4);
}

function scoreCompleteness(
  input: CvDocument | string,
  fullText: string
): {
  points: number;
  warnings: AtsWarning[];
} {
  const warnings: AtsWarning[] = [];
  let points = 0;

  if (typeof input === "string") {
    const lower = fullText.toLowerCase();
    const hasContact = EMAIL_REGEX.test(fullText) || PHONE_REGEX.test(fullText);
    const hasSummary =
      /ringkasan|profil|summary|objective|tentang/i.test(lower) || fullText.length > 250;
    const hasExperience = /pengalaman|experience|magang|intern|proyek|project/i.test(lower);
    const hasEducation = /pendidikan|education|universitas|institut|politeknik|sarjana|s1|d3/i.test(
      lower
    );
    const hasSkills = /keahlian|skills|kompetensi|teknologi/i.test(lower);

    if (hasContact) points += 8;
    else
      warnings.push({
        id: "missing-contact",
        severity: "error",
        message: "Kontak (email/nomor HP) belum terdeteksi di CV.",
      });

    if (hasSummary) points += 5;
    if (hasExperience) points += 8;
    else
      warnings.push({
        id: "missing-experience",
        severity: "error",
        message: "Bagian Pengalaman Kerja atau Proyek belum ditemukan.",
      });

    if (hasEducation) points += 5;
    else
      warnings.push({
        id: "missing-education",
        severity: "warn",
        message: "Bagian Pendidikan belum terdeteksi secara jelas.",
      });

    if (hasSkills) points += 4;
    else
      warnings.push({
        id: "missing-skills",
        severity: "warn",
        message: "Daftar Keahlian belum terdeteksi untuk pencocokan ATS.",
      });

    return { points: Math.min(30, points), warnings };
  }

  const hasContact = Boolean(input.contact.email.trim() && input.contact.phone.trim());
  if (hasContact) {
    points += 8;
  } else {
    warnings.push({
      id: "missing-contact",
      severity: "error",
      message: "Lengkapi email dan nomor telepon aktif pada bagian Kontak.",
    });
  }

  if (input.summary.trim().length >= 40) {
    points += 5;
  } else {
    warnings.push({
      id: "short-summary",
      severity: "warn",
      message: "Ringkasan Profil terlalu singkat; tulis 2–3 kalimat pencapaian utama Anda.",
    });
  }

  if (
    input.experiences.length > 0 ||
    (input.projects ?? []).length > 0 ||
    input.organizations.length > 0
  ) {
    points += 8;
  } else {
    warnings.push({
      id: "missing-experience",
      severity: "error",
      message: "Tambahkan minimal 1 Pengalaman Kerja, Proyek, atau Pengalaman Organisasi.",
    });
  }

  if (input.educations.length > 0) {
    points += 5;
  } else {
    warnings.push({
      id: "missing-education",
      severity: "warn",
      message: "Tambahkan riwayat Pendidikan agar profil lebih lengkap di mata HR.",
    });
  }

  if (input.skills.length >= 3) {
    points += 4;
  } else {
    warnings.push({
      id: "few-skills",
      severity: "warn",
      message: "Cantumkan minimal 3 keahlian relevan agar lebih mudah lolos filter kata kunci ATS.",
    });
  }

  return { points: Math.min(30, points), warnings };
}

function evaluateKeywordMatch(
  fullTextLower: string,
  completenessPoints: number,
  jobDescription?: string
): { points: number; matchedKeywords: string[]; missingKeywords: string[]; warning?: AtsWarning } {
  const jdKeywords = extractKeywordsFromJobDescription(jobDescription ?? "");
  if (jdKeywords.length === 0) {
    const baseline =
      fullTextLower.trim().length < 30 ? 0 : Math.round((completenessPoints / 30) * 20);
    return {
      points: baseline,
      matchedKeywords: [],
      missingKeywords: [],
      warning:
        fullTextLower.trim().length >= 30
          ? {
              id: "no-job-desc",
              severity: "warn",
              message:
                "Tempel deskripsi lowongan target untuk mengukur kecocokan kata kunci ATS secara presisi.",
            }
          : undefined,
    };
  }

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of jdKeywords) {
    const lower = kw.toLowerCase();
    const escaped = lower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (regex.test(fullTextLower)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const ratio = matchedKeywords.length / jdKeywords.length;
  const points = Math.round(ratio * 25);

  const warning: AtsWarning | undefined =
    missingKeywords.length > 0
      ? {
          id: "keyword-gaps",
          severity: "warn",
          message: `Ada ${missingKeywords.length} kata kunci lowongan yang belum muncul di CV Anda: ${missingKeywords.slice(0, 5).join(", ")}.`,
        }
      : {
          id: "keyword-pass",
          severity: "pass",
          message: "Seluruh kata kunci utama dari deskripsi lowongan telah tercakup di CV Anda.",
        };

  return { points, matchedKeywords, missingKeywords, warning };
}

/**
 * Evaluates a structured Pure Harvard CvDocument or extracted plain-text CV deterministically (0-100).
 */
export function evaluateAtsScore(
  input: CvDocument | string,
  jobDescription = ""
): AtsEvaluationResult {
  const cleanedInput = typeof input === "string" ? input : sanitizeCvForExport(input);
  const fullText = typeof cleanedInput === "string" ? cleanedInput : flattenCvToText(cleanedInput);
  const trimmedText = fullText.trim();
  const fullTextLower = trimmedText.toLowerCase();

  if (trimmedText.length < 30) {
    return {
      score: 5,
      breakdown: {
        completeness: 0,
        impactMetrics: 0,
        actionVerbs: 0,
        keywordMatch: 0,
        formatting: 5,
      },
      matchedKeywords: [],
      missingKeywords: extractKeywordsFromJobDescription(jobDescription),
      warnings: [
        {
          id: "unreadable-text",
          severity: "error",
          message:
            typeof cleanedInput === "string"
              ? "Teks CV terlalu sedikit atau tidak terbaca. Jika Anda mengunggah PDF, pastikan PDF berisi teks asli (bukan hasil scan gambar)."
              : "Mulai isi nama, kontak, dan pengalaman kerja pada lembaran CV untuk menghitung skor ATS secara penuh.",
        },
      ],
    };
  }

  const warnings: AtsWarning[] = [];
  const completenessResult = scoreCompleteness(cleanedInput, trimmedText);
  warnings.push(...completenessResult.warnings);

  const isRawString = typeof cleanedInput === "string";
  const highlightLines = isRawString
    ? extractLinesFromRawText(trimmedText)
    : extractHighlightLines(cleanedInput);
  const impactMetrics = scoreImpactMetrics(highlightLines, trimmedText, isRawString);
  if (impactMetrics === 0) {
    warnings.push({
      id: "missing-metrics",
      severity: "warn",
      message:
        "Tambahkan metrik terukur (angka, persentase %, atau nominal Rp) pada poin pencapaian.",
    });
  }

  const actionVerbs = scoreActionVerbs(highlightLines, fullTextLower, isRawString);
  if (actionVerbs < 8) {
    warnings.push({
      id: "weak-verbs",
      severity: "warn",
      message:
        "Awali poin pengalaman dengan kata kerja aktif yang kuat (mis. Mengembangkan, Meningkatkan, Mengelola).",
    });
  }

  const keywordResult = evaluateKeywordMatch(
    fullTextLower,
    completenessResult.points,
    jobDescription
  );
  if (keywordResult.warning) {
    warnings.push(keywordResult.warning);
  }

  let formatting = 10;
  if (trimmedText.length > 6500) {
    formatting -= 3;
    warnings.push({
      id: "too-long",
      severity: "warn",
      message:
        "Panjang teks CV melebihi batas ideal 1–2 halaman A4; pertimbangkan meringkas poin lama.",
    });
  }

  const totalScore = Math.max(
    0,
    Math.min(
      100,
      completenessResult.points +
        impactMetrics +
        actionVerbs +
        keywordResult.points +
        Math.max(0, formatting)
    )
  );

  return {
    score: totalScore,
    breakdown: {
      completeness: completenessResult.points,
      impactMetrics,
      actionVerbs,
      keywordMatch: keywordResult.points,
      formatting: Math.max(0, formatting),
    },
    matchedKeywords: keywordResult.matchedKeywords,
    missingKeywords: keywordResult.missingKeywords,
    warnings,
  };
}
