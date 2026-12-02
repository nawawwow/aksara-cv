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
  "mendirikan",
  "merintis",
  "memelihara",
  "menghilangkan",
  "mengarahkan",
  "memproses",
  "menyurvei",
  "membimbing",
  "meraih",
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
  "directed",
  "founded",
  "chaired",
  "steered",
  "eliminated",
  "enabled",
  "pioneered",
  "authored",
  "shipped",
  "scaled",
  "conducted",
  "maintained",
  "resolved",
  "completed",
  "earned",
] as const;

const ALL_ACTION_VERBS_SET = new Set<string>([...INDONESIAN_ACTION_VERBS, ...ENGLISH_ACTION_VERBS]);

/** Optional single leading adverb/modifier allowed immediately before a strong action verb. */
const ALLOWED_LEADING_ADVERBS = new Set([
  "successfully",
  "independently",
  "proactively",
  "collaboratively",
  "consistently",
  "actively",
  "jointly",
  "directly",
  "solely",
  "rapidly",
  "berhasil",
  "secara",
  "aktif",
  "langsung",
]);

const PASSIVE_OR_WEAK_PREFIX_REGEX =
  /^(?:responsible\s+for|helped|assisted|worked\s+on|was\s+|were\s+|tasked\s+with|involved\s+in|participated\s+in|bertanggung\s+jawab|membantu|melakukan|menyediakan|terlibat\s+dalam|ditugaskan|dipercaya\s+untuk)\b/i;

const STOPWORDS = new Set([
  // Indonesian general & JD filler stopwords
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
  "maksimal",
  "tahun",
  "bidang",
  "membangun",
  "mengembangkan",
  "merancang",
  "memelihara",
  "memastikan",
  "berkolaborasi",
  "bekerja",
  "bersama",
  "lintas",
  "tim",
  "secara",
  "baik",
  "kuat",
  "nilai",
  "tambah",
  "kualifikasi",
  "tanggung",
  "jawab",
  "perusahaan",
  "kandidat",
  "pelamar",
  "mampu",
  "terbiasa",
  "bersedia",
  "diutamakan",
  "disukai",
  "posisi",
  "lowongan",
  "deskripsi",
  "syarat",
  "persyaratan",
  "pekerjaan",
  "kerja",
  "penempatan",
  "aplikasi",
  "sistem",
  "produk",
  "layanan",
  "solusi",
  "berbasis",
  "terkait",
  "lainnya",
  "seperti",
  "melalui",
  "kami",
  "anda",
  "kita",
  // English general & JD filler stopwords
  "the",
  "and",
  "or",
  "in",
  "of",
  "on",
  "at",
  "to",
  "by",
  "as",
  "an",
  "is",
  "be",
  "we",
  "us",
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
  "had",
  "our",
  "your",
  "their",
  "who",
  "what",
  "how",
  "can",
  "may",
  "must",
  "should",
  "about",
  "across",
  "within",
  "through",
  "between",
  "during",
  "before",
  "after",
  "over",
  "under",
  "into",
  "onto",
  "experience",
  "experienced",
  "skilled",
  "required",
  "requirements",
  "requirement",
  "preferred",
  "qualifications",
  "qualification",
  "responsibilities",
  "responsibility",
  "looking",
  "seeking",
  "strong",
  "solid",
  "good",
  "great",
  "excellent",
  "bonus",
  "plus",
  "hybrid",
  "remote",
  "onsite",
  "candidate",
  "candidates",
  "skills",
  "skill",
  "using",
  "able",
  "ability",
  "familiar",
  "familiarity",
  "knowledge",
  "understanding",
  "proficient",
  "proficiency",
  "work",
  "working",
  "team",
  "teams",
  "years",
  "year",
  "role",
  "position",
  "job",
  "company",
  "join",
  "opportunity",
  "build",
  "building",
  "develop",
  "developing",
  "maintain",
  "maintaining",
  "ensure",
  "ensuring",
  "collaborate",
  "collaborating",
  "design",
  "designing",
  "create",
  "creating",
  "write",
  "writing",
  "deliver",
  "delivering",
  "improve",
  "improving",
  "drive",
  "own",
  "help",
  "support",
  "closely",
  "cross",
  "functional",
  "fast",
  "paced",
  "environment",
  "high",
  "quality",
  "modern",
  "best",
  "practices",
  "solutions",
  "systems",
  "applications",
  "application",
  "products",
  "product",
  "services",
  "service",
  "platform",
  "platforms",
  "based",
  "related",
  "including",
  "such",
  "well",
  "also",
  "etc",
  "new",
  "all",
  "any",
  "more",
  "most",
  "other",
  "full",
  "time",
  "part",
  "salary",
  "benefits",
]);

/** Curated high-signal multi-word technical phrases extracted alongside single tokens. */
const KNOWN_TECHNICAL_BIGRAMS = new Set([
  "machine learning",
  "deep learning",
  "natural language",
  "computer vision",
  "data science",
  "data engineering",
  "data analysis",
  "data warehouse",
  "data structures",
  "rest api",
  "restful api",
  "graphql api",
  "tailwind css",
  "unit testing",
  "integration testing",
  "automated testing",
  "test automation",
  "design system",
  "design systems",
  "state management",
  "version control",
  "cloud computing",
  "distributed systems",
  "system design",
  "clean architecture",
  "event driven",
  "web performance",
  "core web",
  "project management",
  "product management",
  "agile scrum",
  "continuous integration",
  "continuous deployment",
  "continuous delivery",
  "google cloud",
  "amazon web",
  "azure devops",
  "react native",
  "sql server",
  "power bi",
  "looker studio",
  "apache kafka",
  "apache spark",
  "spring boot",
  "github actions",
  "gitlab ci",
  "prompt engineering",
]);

/** Protected slash-delimited technical compounds preserved intact before clause splitting. */
const SLASH_COMPOUND_REGEX = /\b(?:CI\/CD|UI\/UX|TCP\/IP|HTML\/CSS|C\/C\+\+|PL\/SQL)\b/gi;

const METRIC_REGEX =
  /(\d+([.,]\d+)?\s*(%|persen|x|kali|ribu|juta|miliar|tahun|bulan|minggu|hari|ms|s\b|fps|k\b|\+)?|rp\s*\d+|\$\s*\d+)/gi;
const EMAIL_REGEX = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_REGEX = /(?:\+62|62|0)[\s-]?\d[\d\s-]{6,14}\d/;

const VERSION_OR_PRODUCT_NUMBER_REGEX =
  /\b(?:react|next\.?js|vue(?:\.?js)?|angular|svelte|nuxt|node(?:\.?js)?|python|java|jdk|php|ruby|rust|go|golang|\.net(?:\s*core)?|dotnet|typescript|tailwind(?:\s+css)?|bootstrap|zod|zustand|vitest|playwright|webpack|vite|postgres(?:ql)?|mysql|mariadb|mongodb|redis|sqlite|oracle|docker|kubernetes|k8s|x-plane|unity|unreal(?:\s+engine)?|godot|blender|figma|photoshop|excel|office|windows|macos|ubuntu|debian|ios|android|directx|opengl|vulkan|webgl|http|tls|ssl|oauth|wcag|iso|ieee|rfc|pci\s*dss|soc|gdpr|sap|ecmascript|html|css|gemini|gpt|claude|llama|qwen|deepseek|mistral|cuda)\s*[-/]?\s*v?\d+(?:[._]\d+)*\b/gi;

const COMPACT_TECH_NUMBER_REGEX =
  /\b(?:win32|win64|web3|web2|html5|css3|es6|es20\d{2}|ipv4|ipv6|utf-?8|sha-?256|sha-?512|aes-?256|h\.?264|h\.?265|b2b|b2c|c2c|s1|s2|s3|d3|d4|2d|3d|32-?bit|64-?bit|x64|x86|arm64|v\d+(?:\.\d+)*)\b/gi;

/**
 * Extracts normalized, deduplicated domain/technical keywords (including high-signal
 * 2-word technical bigrams alongside single tokens) from a job description.
 */
export function extractKeywordsFromJobDescription(jobDescription: string): string[] {
  const trimmed = jobDescription.trim();
  if (!trimmed) return [];

  const seen = new Set<string>();
  const bigrams: string[] = [];
  const singles: string[] = [];

  // Preserve known slash compounds like CI/CD & UI/UX before splitting clauses on '/'
  const protectedSlashTokens: string[] = [];
  const protectedText = trimmed.replace(SLASH_COMPOUND_REGEX, (match) => {
    const idx = protectedSlashTokens.push(match) - 1;
    return ` __SLASH_${idx}__ `;
  });

  const restoreToken = (token: string): string =>
    token.replace(/__SLASH_(\d+)__/g, (_, i: string) => protectedSlashTokens[Number(i)] ?? "");

  const clauses = protectedText.split(/[,;/|()[\]{}\n]+/);

  for (const clause of clauses) {
    const words = clause
      .trim()
      .split(/\s+/)
      .map((raw) => restoreToken(raw).replace(/^[.,:;!?'"`]+|[.,:;!?'"`]+$/g, ""))
      .filter((w) => w.length >= 2);

    // 1. Detect high-signal 2-word technical bigrams within the same clause
    for (let i = 0; i < words.length - 1; i += 1) {
      const w1 = words[i]!;
      const w2 = words[i + 1]!;
      const l1 = w1.toLowerCase();
      const l2 = w2.toLowerCase();
      if (STOPWORDS.has(l1) || STOPWORDS.has(l2)) continue;
      if (/^\d+$/.test(l1) || /^\d+$/.test(l2)) continue;

      const phrase = `${w1} ${w2}`;
      const phraseLower = `${l1} ${l2}`;
      const isKnownBigram = KNOWN_TECHNICAL_BIGRAMS.has(phraseLower);
      const bothProperTechnical =
        /^[A-Z]/.test(w1) && /^[A-Z]/.test(w2) && (w1.length >= 3 || w2.length >= 3);

      if ((isKnownBigram || bothProperTechnical) && !seen.has(phraseLower)) {
        seen.add(phraseLower);
        bigrams.push(phrase);
      }
    }

    // 2. Extract single domain/technical tokens
    for (const word of words) {
      const lower = word.toLowerCase();
      if (STOPWORDS.has(lower)) continue;
      if (/^\d+$/.test(lower)) continue;
      if (!seen.has(lower)) {
        seen.add(lower);
        singles.push(word);
      }
    }
  }

  // Interleave/prioritize bigrams first while ensuring single tokens fit comfortably within cap
  const maxBigrams = Math.min(bigrams.length, 10);
  const selectedBigrams = bigrams.slice(0, maxBigrams);
  const remainingSlots = 30 - selectedBigrams.length;
  return [...selectedBigrams, ...singles.slice(0, remainingSlots)];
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

/**
 * Checks whether a single highlight bullet genuinely leads with a strong active verb
 * (allowing at most one optional leading adverb/modifier and rejecting passive/weak starters).
 */
export function startsWithActionVerb(line: string): boolean {
  const normalized = line
    .replace(/^[\s•●▪◦\-–—*]+/, "")
    .trim()
    .toLowerCase();
  if (!normalized) return false;
  if (PASSIVE_OR_WEAK_PREFIX_REGEX.test(normalized)) return false;

  const tokens = normalized.split(/[\s,;:()]+/).filter(Boolean);
  const first = tokens[0]?.replace(/^co-/, "") ?? "";
  if (ALL_ACTION_VERBS_SET.has(first)) return true;

  if (tokens.length >= 2 && ALLOWED_LEADING_ADVERBS.has(tokens[0]!)) {
    const second = tokens[1]!.replace(/^co-/, "");
    if (ALL_ACTION_VERBS_SET.has(second)) return true;
  }

  return false;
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
      if (startsWithActionVerb(line)) {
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

/**
 * Strips non-metric numbers (phones, emails, year ranges, standalone calendar years,
 * software/framework versions like React 19 / Next.js 16 / Zod v4 / X-Plane 12, and
 * architecture labels like Win32 / Web3 / WCAG 2.2) so only real quantitative impact
 * metrics count toward the ATS impact score.
 */
export function stripNonMetricNumbers(text: string): string {
  return text
    .replace(PHONE_REGEX, " ")
    .replace(EMAIL_REGEX, " ")
    .replace(/\b(?:19|20)\d{2}\s*[-–—]\s*(?:(?:19|20)\d{2}|sekarang|present)\b/gi, " ")
    .replace(VERSION_OR_PRODUCT_NUMBER_REGEX, " ")
    .replace(COMPACT_TECH_NUMBER_REGEX, " ")
    .replace(/\b(?:version|versi)\s+\d+(?:\.\d+)*\b/gi, " ")
    .replace(/\(\s*(?:19|20)\d{2}\s*\)/g, " ");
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
