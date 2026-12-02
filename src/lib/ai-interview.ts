import { z } from "zod";
import { ENGLISH_ACTION_VERBS, evaluateAtsScore, INDONESIAN_ACTION_VERBS } from "./ats-scorer";
import {
  cvDocumentSchema,
  cvLocaleSchema,
  hasEducationContent,
  hasExperienceContent,
  hasOrganizationContent,
  hasProjectContent,
  sanitizeCvForExport,
  toSafeHref,
  type CvDocument,
  type CvEducation,
  type CvExperience,
  type CvLocale,
  type CvOrganization,
  type CvProject,
} from "./cv-schema";

export const MAX_INTERVIEW_MESSAGES = 120;
export const MAX_BUBBLES_PER_TURN = 3;
export const MAX_PROBES_PER_TOPIC = 5;

export const INTERVIEW_TARGET_PAGE_LENGTHS = [1, 2] as const;
export type InterviewTargetPageLength = (typeof INTERVIEW_TARGET_PAGE_LENGTHS)[number];
export const interviewTargetPageLengthSchema = z.union([z.literal(1), z.literal(2)]);

export const INTERVIEW_PATCH_SECTION_KEYS = [
  "profile",
  "contact",
  "summary",
  "experiences",
  "projects",
  "educations",
  "organizations",
  "skills",
  "certifications",
] as const;

export type InterviewPatchSectionKey = (typeof INTERVIEW_PATCH_SECTION_KEYS)[number];

export const INTERVIEW_TURN_INTENTS = [
  "rapport",
  "collect_fact",
  "probe_deeper",
  "transition",
  "wrap_up",
] as const;

export type InterviewTurnIntent = (typeof INTERVIEW_TURN_INTENTS)[number];

export const interviewTurnIntentSchema = z.enum(INTERVIEW_TURN_INTENTS);

export const INTERVIEW_STAGE_KEYS = [
  "profile",
  "experiences",
  "projects",
  "educations",
  "organizations",
  "skills_certs",
] as const;

export type InterviewStageKey = (typeof INTERVIEW_STAGE_KEYS)[number];

export interface InterviewStageMeta {
  key: InterviewStageKey;
  index: number;
  label: string;
}

export const INTERVIEW_STAGES: readonly InterviewStageMeta[] = [
  { key: "profile", index: 1, label: "Profil & Target Peran" },
  { key: "experiences", index: 2, label: "Pengalaman Kerja" },
  { key: "projects", index: 3, label: "Proyek Unggulan" },
  { key: "educations", index: 4, label: "Pendidikan" },
  { key: "organizations", index: 5, label: "Organisasi & Kepemimpinan" },
  { key: "skills_certs", index: 6, label: "Keahlian & Sertifikasi" },
] as const;

export function getInterviewStageMeta(key: InterviewStageKey): InterviewStageMeta {
  return INTERVIEW_STAGES.find((stage) => stage.key === key) ?? INTERVIEW_STAGES[0]!;
}

export const interviewStageKeySchema = z.enum(INTERVIEW_STAGE_KEYS);

export const interviewMessageSchema = z.object({
  role: z.enum(["assistant", "user"]),
  content: z
    .string()
    .trim()
    .min(1, "Isi pesan tidak boleh kosong.")
    .max(1500, "Pesan maksimal 1500 karakter."),
  bubbles: z.array(z.string().trim().min(1).max(400)).min(1).max(MAX_BUBBLES_PER_TURN).optional(),
});

export type InterviewMessage = z.infer<typeof interviewMessageSchema>;

/**
 * Returns the individual chat bubbles for a message, falling back cleanly to [message.content]
 * for user messages or legacy single-bubble assistant sessions.
 */
export function getMessageBubbles(message: InterviewMessage): string[] {
  if (
    message.role === "assistant" &&
    Array.isArray(message.bubbles) &&
    message.bubbles.length > 0
  ) {
    return message.bubbles;
  }
  return [message.content];
}

export const interviewRequestSchema = z.object({
  action: z.enum(["start", "chat", "finalize"]),
  cvLocale: cvLocaleSchema.optional(),
  targetPageLength: interviewTargetPageLengthSchema.optional().default(1),
  currentDocument: cvDocumentSchema,
  jobDescription: z.string().trim().max(6000).optional().default(""),
  messages: z
    .array(interviewMessageSchema)
    .max(
      MAX_INTERVIEW_MESSAGES,
      `Sesi wawancara mencapai batas maksimal ${MAX_INTERVIEW_MESSAGES} pesan. Klik "Selesai & Susun CV" untuk menerapkan hasil wawancara.`
    )
    .default([]),
  skipCurrentTopic: z.boolean().optional().default(false),
  currentTopicKey: z.string().trim().max(80).optional().default(""),
  currentTopicProbeCount: z.number().int().min(0).max(10).optional().default(0),
});

export type InterviewRequest = z.infer<typeof interviewRequestSchema>;

export const interviewTurnResponseSchema = z.object({
  bubbles: z.array(z.string().trim().min(1).max(400)).min(1).max(MAX_BUBBLES_PER_TURN),
  reply: z.string().trim().min(1).max(1400),
  intent: interviewTurnIntentSchema,
  stage: interviewStageKeySchema,
  stageIndex: z.number().int().min(1).max(INTERVIEW_STAGES.length),
  stageLabel: z.string().trim().min(1).max(80),
  topicKey: z.string().trim().min(1).max(80).optional(),
  readyToFinalize: z.boolean(),
});

export type InterviewTurnResponse = z.infer<typeof interviewTurnResponseSchema>;

const patchContactSchema = z
  .object({
    email: z.string().trim().max(160).optional(),
    phone: z.string().trim().max(40).optional(),
    location: z.string().trim().max(120).optional(),
    linkedin: z.string().trim().max(300).optional(),
    portfolio: z.string().trim().max(300).optional(),
  })
  .optional();

const patchExperienceSchema = z.object({
  company: z.string().trim().max(120).default(""),
  role: z.string().trim().max(120).default(""),
  location: z.string().trim().max(120).default(""),
  period: z.string().trim().max(80).default(""),
  highlights: z.array(z.string().trim().min(1).max(500)).max(12).default([]),
});

const patchProjectSchema = z.object({
  name: z.string().trim().max(140).default(""),
  role: z.string().trim().max(120).default(""),
  context: z.string().trim().max(100).default(""),
  period: z.string().trim().max(80).default(""),
  highlights: z.array(z.string().trim().min(1).max(500)).max(8).default([]),
});

const patchEducationSchema = z.object({
  institution: z.string().trim().max(160).default(""),
  degree: z.string().trim().max(100).default(""),
  fieldOfStudy: z.string().trim().max(120).default(""),
  location: z.string().trim().max(120).default(""),
  period: z.string().trim().max(80).default(""),
  gpa: z.string().trim().max(32).default(""),
  highlights: z.array(z.string().trim().min(1).max(300)).max(6).default([]),
});

const patchOrganizationSchema = z.object({
  organization: z.string().trim().max(160).default(""),
  role: z.string().trim().max(120).default(""),
  location: z.string().trim().max(120).default(""),
  period: z.string().trim().max(80).default(""),
  highlights: z.array(z.string().trim().min(1).max(400)).max(8).default([]),
});

export const interviewDraftPatchSchema = z.object({
  fullName: z.string().trim().max(120).optional(),
  headline: z.string().trim().max(160).optional(),
  contact: patchContactSchema,
  summary: z.string().trim().max(2000).optional(),
  experiences: z.array(patchExperienceSchema).max(20).optional(),
  projects: z.array(patchProjectSchema).max(15).optional(),
  educations: z.array(patchEducationSchema).max(10).optional(),
  organizations: z.array(patchOrganizationSchema).max(15).optional(),
  skills: z.array(z.string().trim().min(1).max(80)).max(40).optional(),
  certifications: z.array(z.string().trim().min(1).max(160)).max(20).optional(),
});

export type InterviewDraftPatch = z.infer<typeof interviewDraftPatchSchema>;

export const interviewFinalizeResponseSchema = z.object({
  summaryMessage: z.string().trim().min(2).max(1200),
  highlights: z.array(z.string().trim().min(1).max(200)).max(12),
  targetJobDescription: z.string().trim().max(6000).optional(),
  patch: interviewDraftPatchSchema,
});

export type InterviewFinalizeResponse = z.infer<typeof interviewFinalizeResponseSchema>;

export interface InterviewChangeSummaryItem {
  key: InterviewPatchSectionKey;
  section: string;
  detail: string;
  status: "baru" | "diperbarui";
}

/**
 * Escapes XML special characters before interpolating untrusted user content into prompt tags.
 */
export function escapeXmlTagContent(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Formats an interview transcript into XML while compacting older turns once a conversation
 * grows long, keeping recent turns (and, on finalize, all user facts) verbatim.
 */
export function formatTranscriptForPrompt(
  messages: InterviewMessage[],
  options?: {
    mode?: "turn" | "finalize";
    maxVerbatimTurns?: number;
  }
): string {
  if (messages.length === 0) return "<empty />";

  const mode = options?.mode ?? "turn";
  const maxVerbatimTurns = options?.maxVerbatimTurns ?? (mode === "finalize" ? 40 : 20);
  const compactionThreshold = maxVerbatimTurns + 4;

  if (messages.length <= compactionThreshold) {
    return messages
      .map(
        (msg, idx) =>
          `<turn index="${idx + 1}" role="${msg.role}">${escapeXmlTagContent(msg.content)}</turn>`
      )
      .join("\n");
  }

  const splitIndex = messages.length - maxVerbatimTurns;
  const olderMessages = messages.slice(0, splitIndex);
  const recentMessages = messages.slice(splitIndex);

  const digestLines = olderMessages
    .map((msg, idx) => {
      const normalized = msg.content.replace(/\s+/g, " ").trim();
      if (mode === "finalize") {
        // Never truncate user facts during finalize; only condense verbose assistant prompts
        const condensed =
          msg.role === "user"
            ? normalized
            : normalized.length > 140
              ? `${normalized.slice(0, 137)}...`
              : normalized;
        return `<digest_turn index="${idx + 1}" role="${msg.role}">${escapeXmlTagContent(condensed)}</digest_turn>`;
      }

      const maxLen = msg.role === "user" ? 240 : 120;
      const condensed =
        normalized.length > maxLen ? `${normalized.slice(0, maxLen - 3)}...` : normalized;
      return `<digest_turn index="${idx + 1}" role="${msg.role}">${escapeXmlTagContent(condensed)}</digest_turn>`;
    })
    .join("\n");

  const recentLines = recentMessages
    .map(
      (msg, idx) =>
        `<turn index="${splitIndex + idx + 1}" role="${msg.role}">${escapeXmlTagContent(msg.content)}</turn>`
    )
    .join("\n");

  return [
    `<earlier_conversation_digest omitted_verbatim_count="${olderMessages.length}">`,
    digestLines,
    "</earlier_conversation_digest>",
    recentLines,
  ].join("\n");
}

function normalizeLookupKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

const ENTITY_PREFIX_REGEX = /^(?:pt|cv|ud|fa|pd|yayasan|perusahaan|koperasi|the)\b\s*/i;
const ENTITY_SUFFIX_REGEX = /\s*\b(?:tbk|inc|ltd|llc|corp|co|pte|gmbh|persero)$/i;

/**
 * Normalizes company, project, institution, and organization names for fuzzy deduplication:
 * strips subtitles after dashes/colons, parenthetical qualifiers, punctuation, and legal prefixes/suffixes.
 */
export function normalizeEntityLookupKey(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  const subtitleParts = trimmed.split(/\s*(?:—|–|:|\s-\s)\s*/);
  const primarySegment =
    subtitleParts[0] && subtitleParts[0].trim().length >= 3 ? subtitleParts[0] : trimmed;

  const withoutParens = primarySegment.replace(/\s*\([^)]*\)\s*/g, " ");
  let cleaned = withoutParens
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Iteratively strip repeated legal prefixes/suffixes (e.g., "PT. ... Tbk")
  let previous = "";
  while (cleaned !== previous) {
    previous = cleaned;
    cleaned = cleaned.replace(ENTITY_PREFIX_REGEX, "").replace(ENTITY_SUFFIX_REGEX, "").trim();
  }

  return cleaned || normalizeLookupKey(trimmed);
}

/**
 * Returns true when two entity names refer to the same company, project, institution,
 * or organization despite punctuation, legal prefixes, subtitles, or shortened mentions.
 */
export function areEntityNamesSimilar(a: string, b: string): boolean {
  const normA = normalizeEntityLookupKey(a);
  const normB = normalizeEntityLookupKey(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const [shorter, longer] = normA.length <= normB.length ? [normA, normB] : [normB, normA];
  if (shorter.length < 4) return false;

  return longer.startsWith(`${shorter} `) || longer.endsWith(` ${shorter}`);
}

function pickPreferredEntityName(existingName: string, incomingName: string): string {
  const existingTrimmed = existingName.trim();
  const incomingTrimmed = incomingName.trim();
  if (!incomingTrimmed) return existingTrimmed;
  if (!existingTrimmed) return incomingTrimmed;
  if (normalizeLookupKey(existingTrimmed) === normalizeLookupKey(incomingTrimmed)) {
    return incomingTrimmed;
  }
  return incomingTrimmed.length >= existingTrimmed.length ? incomingTrimmed : existingTrimmed;
}

function makeInterviewEntryId(prefix: string, index: number): string {
  return `${prefix}-ai-${index + 1}-${Date.now().toString(36)}`;
}

function sanitizeOptionalEmail(raw: string | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : "";
}

function sanitizeOptionalUrl(raw: string | undefined): string {
  if (!raw) return "";
  const safe = toSafeHref(raw);
  return safe ? raw.trim() : "";
}

function mergeUniqueStrings(existing: string[], incoming: string[], maxItems: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of [...existing, ...incoming]) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = normalizeLookupKey(trimmed);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
    if (result.length >= maxItems) break;
  }

  return result;
}

/**
 * Builds the authoritative AksaraCV deterministic ATS scoring rubric block directly from
 * ats-scorer.ts constants so interview coaching and CV finalization target 90-100/100 scores.
 */
export function buildAtsRubricPromptBlock(cvLocale: CvLocale): string {
  const verbs = cvLocale === "en" ? ENGLISH_ACTION_VERBS : INDONESIAN_ACTION_VERBS;
  const weakVerbWarning =
    cvLocale === "en"
      ? "DILARANG mengawali bullet dengan kata kerja pasif/lemah seperti 'Responsible for', 'Helped', 'Worked on', 'Did', atau 'Provided'."
      : "DILARANG mengawali bullet dengan kata kerja pasif/lemah seperti 'Melakukan', 'Menyediakan', 'Membantu', 'Bertanggung jawab', atau 'Menjadi'.";

  return [
    "RUBRIK PENILAIAN SKOR ATS AKURAT AKSARACV (Total 100 Poin — Target >= 90/100):",
    "- Kelengkapan (30 poin + mempengaruhi 20 poin baseline Kata Kunci tanpa JD):",
    "  * Email aktif DAN Nomor Telepon aktif (+8 poin langsung +5 poin efek ke baseline Kata Kunci = 13 poin!).",
    "  * Ringkasan Profil padat >= 40 karakter / 2–3 kalimat (+5 poin).",
    "  * Minimal 1 Pengalaman Kerja / Proyek / Organisasi (+8 poin).",
    "  * Riwayat Pendidikan (+5 poin).",
    "  * Minimal 3 Keahlian relevan (+4 poin).",
    "- Metrik Dampak Terukur (20 poin): Dihitung dari rasio bullet pada Pengalaman Kerja, Proyek, dan Organisasi yang memuat angka/skala/dampak nyata (%, jumlah pengguna/perangkat/anggota/acara/tes, efisiensi waktu, ms, Rp, kali/x). Target >= 85% bullet memuat angka/skala NYATA hasil penggalian (tetap dilarang mengarang angka!).",
    `- Kata Kerja Aktif (15 poin): Dihitung dari rasio bullet pada Pengalaman Kerja, Proyek, dan Organisasi yang memuat kata kerja aktif terverifikasi (${cvLocale === "en" ? "English" : "Bahasa Indonesia"}): ${verbs.join(", ")}. ${weakVerbWarning}`,
    "- Kata Kunci Lowongan (25 poin): Tanpa Deskripsi Lowongan (JD), maksimal 20/25 (berbasis kelengkapan). Dengan JD target, seluruh kata kunci teknis/domain yang benar-benar dikuasai pengguna wajib muncul secara alami di headline, ringkasan, bullet, dan keahlian untuk menembus 25/25.",
    "- Format ATS (10 poin): Panjang total CV ideal <= 6500 karakter (1–2 halaman A4), setiap entri organisasi yang dibahas harus memiliki bullet pencapaian konkret.",
  ].join("\n");
}

/**
 * Produces a concise sanitized summary of what is already populated vs. missing on the user's CV
 * (including live ATS diagnostics when populated) so Gemini asks adaptive deep-probing questions.
 */
export function buildCvContextSummary(rawDoc: CvDocument, jobDescription = ""): string {
  const clean = sanitizeCvForExport(rawDoc);
  const lines: string[] = [];

  lines.push(`Bahasa CV: ${clean.cvLocale === "en" ? "English" : "Bahasa Indonesia"}`);
  lines.push(`Nama Lengkap: ${clean.fullName || "(belum diisi)"}`);
  lines.push(`Headline/Target Peran: ${clean.headline || "(belum diisi)"}`);

  const contactBits = [
    clean.contact.location ? `Lokasi=${clean.contact.location}` : null,
    clean.contact.phone ? `Telp=${clean.contact.phone}` : null,
    clean.contact.email ? `Email=${clean.contact.email}` : null,
    clean.contact.linkedin ? `LinkedIn=${clean.contact.linkedin}` : null,
    clean.contact.portfolio ? `Portofolio=${clean.contact.portfolio}` : null,
  ].filter(Boolean);
  lines.push(`Kontak terisi: ${contactBits.length > 0 ? contactBits.join(", ") : "(belum diisi)"}`);
  lines.push(`Ringkasan Profil: ${clean.summary || "(belum diisi)"}`);

  if (clean.experiences.length > 0) {
    lines.push(
      `Pengalaman Kerja (${clean.experiences.length}): ${clean.experiences
        .map(
          (exp) =>
            `${exp.role || "?"} di ${exp.company || "?"} (${exp.location || "lokasi?"}, ${exp.period || "periode?"}, ${exp.highlights.length} poin)`
        )
        .join("; ")}`
    );
  } else {
    lines.push("Pengalaman Kerja: (belum diisi)");
  }

  if (clean.projects.length > 0) {
    lines.push(
      `Proyek (${clean.projects.length}): ${clean.projects
        .map(
          (p) =>
            `${p.name || "?"} (${p.role || "?"}, ${p.period || "periode?"}, ${p.highlights.length} poin)`
        )
        .join("; ")}`
    );
  } else {
    lines.push("Proyek: (belum diisi)");
  }

  if (clean.educations.length > 0) {
    lines.push(
      `Pendidikan (${clean.educations.length}): ${clean.educations
        .map(
          (e) =>
            `${[e.degree, e.fieldOfStudy].filter(Boolean).join(" ") || "?"} - ${e.institution || "?"} (${e.location || "lokasi?"}, ${e.period || "periode?"}, IPK=${e.gpa || "?"})`
        )
        .join("; ")}`
    );
  } else {
    lines.push("Pendidikan: (belum diisi)");
  }

  if (clean.organizations.length > 0) {
    lines.push(
      `Organisasi (${clean.organizations.length}): ${clean.organizations
        .map(
          (o) =>
            `${o.role || "?"} di ${o.organization || "?"} (${o.period || "periode?"}, ${o.highlights.length} poin)`
        )
        .join("; ")}`
    );
  } else {
    lines.push("Organisasi: (belum diisi)");
  }

  lines.push(
    clean.skills.length > 0
      ? `Keahlian (${clean.skills.length}): ${clean.skills.join(", ")}`
      : "Keahlian: (belum diisi)"
  );

  lines.push(
    clean.certifications.length > 0
      ? `Sertifikasi (${clean.certifications.length}): ${clean.certifications.join("; ")}`
      : "Sertifikasi: (belum diisi)"
  );

  const hasAnyContent = Boolean(
    clean.fullName ||
    clean.summary ||
    clean.experiences.length > 0 ||
    clean.projects.length > 0 ||
    clean.educations.length > 0 ||
    clean.organizations.length > 0 ||
    clean.skills.length > 0
  );
  if (hasAnyContent) {
    const ats = evaluateAtsScore(clean, jobDescription);
    lines.push(
      `Skor ATS Eksisting: ${ats.score}/100 (Kelengkapan ${ats.breakdown.completeness}/30, Metrik ${ats.breakdown.impactMetrics}/20, Kata Kerja ${ats.breakdown.actionVerbs}/15, Kata Kunci ${ats.breakdown.keywordMatch}/25, Format ${ats.breakdown.formatting}/10)`
    );
    const gaps = ats.warnings
      .filter((w) => w.severity !== "pass")
      .map((w) => w.message)
      .slice(0, 4);
    if (gaps.length > 0) {
      lines.push(`Celah ATS Eksisting: ${gaps.join(" | ")}`);
    }
  }

  return lines.join("\n");
}

function mergeExperiences(
  existing: CvExperience[],
  incoming: NonNullable<InterviewDraftPatch["experiences"]>
): CvExperience[] {
  const validIncoming = incoming.filter((item) =>
    Boolean(item.company || item.role || item.period || item.highlights.length > 0)
  );
  if (validIncoming.length === 0) return existing;

  const populatedExisting = existing.filter(hasExperienceContent);
  if (populatedExisting.length === 0) {
    return validIncoming.slice(0, 20).map((item, idx) => ({
      id: makeInterviewEntryId("exp", idx),
      company: item.company,
      role: item.role,
      location: item.location,
      period: item.period,
      highlights: item.highlights.length > 0 ? item.highlights : [""],
    }));
  }

  const merged = populatedExisting.map((item) => ({
    ...item,
    highlights: [...item.highlights],
  }));

  for (let idx = 0; idx < validIncoming.length; idx += 1) {
    const inc = validIncoming[idx]!;
    const key = normalizeEntityLookupKey(inc.company || inc.role);
    const matchIndex = key
      ? merged.findIndex(
          (item) =>
            (inc.company && areEntityNamesSimilar(item.company, inc.company)) ||
            (!inc.company && inc.role && areEntityNamesSimilar(item.role, inc.role))
        )
      : -1;

    if (matchIndex >= 0) {
      const target = merged[matchIndex]!;
      merged[matchIndex] = {
        ...target,
        company: pickPreferredEntityName(target.company, inc.company),
        role: inc.role || target.role,
        location: inc.location || target.location || "",
        period: inc.period || target.period,
        highlights:
          inc.highlights.length > 0
            ? mergeUniqueStrings(target.highlights, inc.highlights, 12)
            : target.highlights,
      };
    } else if (merged.length < 20) {
      merged.push({
        id: makeInterviewEntryId("exp", idx),
        company: inc.company,
        role: inc.role,
        location: inc.location,
        period: inc.period,
        highlights: inc.highlights.length > 0 ? inc.highlights : [""],
      });
    }
  }

  return merged;
}

function mergeProjects(
  existing: CvProject[],
  incoming: NonNullable<InterviewDraftPatch["projects"]>
): CvProject[] {
  const validIncoming = incoming.filter((item) =>
    Boolean(item.name || item.role || item.context || item.period || item.highlights.length > 0)
  );
  if (validIncoming.length === 0) return existing;

  const populatedExisting = existing.filter(hasProjectContent);
  if (populatedExisting.length === 0) {
    return validIncoming.slice(0, 15).map((item, idx) => ({
      id: makeInterviewEntryId("proj", idx),
      name: item.name,
      role: item.role,
      context: item.context,
      period: item.period,
      highlights: item.highlights.length > 0 ? item.highlights : [""],
    }));
  }

  const merged = populatedExisting.map((item) => ({
    ...item,
    highlights: [...item.highlights],
  }));

  for (let idx = 0; idx < validIncoming.length; idx += 1) {
    const inc = validIncoming[idx]!;
    const matchIndex = inc.name
      ? merged.findIndex((item) => areEntityNamesSimilar(item.name, inc.name))
      : -1;

    if (matchIndex >= 0) {
      const target = merged[matchIndex]!;
      merged[matchIndex] = {
        ...target,
        name: pickPreferredEntityName(target.name, inc.name),
        role: inc.role || target.role,
        context: inc.context || target.context || "",
        period: inc.period || target.period,
        highlights:
          inc.highlights.length > 0
            ? mergeUniqueStrings(target.highlights, inc.highlights, 8)
            : target.highlights,
      };
    } else if (merged.length < 15) {
      merged.push({
        id: makeInterviewEntryId("proj", idx),
        name: inc.name,
        role: inc.role,
        context: inc.context,
        period: inc.period,
        highlights: inc.highlights.length > 0 ? inc.highlights : [""],
      });
    }
  }

  return merged;
}

function mergeEducations(
  existing: CvEducation[],
  incoming: NonNullable<InterviewDraftPatch["educations"]>
): CvEducation[] {
  const validIncoming = incoming.filter((item) =>
    Boolean(
      item.institution ||
      item.degree ||
      item.fieldOfStudy ||
      item.period ||
      item.gpa ||
      item.highlights.length > 0
    )
  );
  if (validIncoming.length === 0) return existing;

  const populatedExisting = existing.filter(hasEducationContent);
  if (populatedExisting.length === 0) {
    return validIncoming.slice(0, 10).map((item, idx) => ({
      id: makeInterviewEntryId("edu", idx),
      institution: item.institution,
      degree: item.degree,
      fieldOfStudy: item.fieldOfStudy,
      location: item.location,
      period: item.period,
      gpa: item.gpa,
      highlights: item.highlights,
    }));
  }

  const merged = populatedExisting.map((item) => ({
    ...item,
    highlights: [...(item.highlights ?? [])],
  }));

  for (let idx = 0; idx < validIncoming.length; idx += 1) {
    const inc = validIncoming[idx]!;
    const matchIndex = inc.institution
      ? merged.findIndex((item) => areEntityNamesSimilar(item.institution, inc.institution))
      : -1;

    if (matchIndex >= 0) {
      const target = merged[matchIndex]!;
      merged[matchIndex] = {
        ...target,
        institution: pickPreferredEntityName(target.institution, inc.institution),
        degree: inc.degree || target.degree,
        fieldOfStudy: inc.fieldOfStudy || target.fieldOfStudy || "",
        location: inc.location || target.location || "",
        period: inc.period || target.period,
        gpa: inc.gpa || target.gpa || "",
        highlights:
          inc.highlights.length > 0
            ? mergeUniqueStrings(target.highlights ?? [], inc.highlights, 6)
            : (target.highlights ?? []),
      };
    } else if (merged.length < 10) {
      merged.push({
        id: makeInterviewEntryId("edu", idx),
        institution: inc.institution,
        degree: inc.degree,
        fieldOfStudy: inc.fieldOfStudy,
        location: inc.location,
        period: inc.period,
        gpa: inc.gpa,
        highlights: inc.highlights,
      });
    }
  }

  return merged;
}

function mergeOrganizations(
  existing: CvOrganization[],
  incoming: NonNullable<InterviewDraftPatch["organizations"]>
): CvOrganization[] {
  const validIncoming = incoming.filter((item) =>
    Boolean(item.organization || item.role || item.period || item.highlights.length > 0)
  );
  if (validIncoming.length === 0) return existing;

  const populatedExisting = existing.filter(hasOrganizationContent);
  if (populatedExisting.length === 0) {
    return validIncoming.slice(0, 15).map((item, idx) => ({
      id: makeInterviewEntryId("org", idx),
      organization: item.organization,
      role: item.role,
      location: item.location,
      period: item.period,
      highlights: item.highlights.length > 0 ? item.highlights : [""],
    }));
  }

  const merged = populatedExisting.map((item) => ({
    ...item,
    highlights: [...item.highlights],
  }));

  for (let idx = 0; idx < validIncoming.length; idx += 1) {
    const inc = validIncoming[idx]!;
    const matchIndex = inc.organization
      ? merged.findIndex((item) => areEntityNamesSimilar(item.organization, inc.organization))
      : -1;

    if (matchIndex >= 0) {
      const target = merged[matchIndex]!;
      merged[matchIndex] = {
        ...target,
        organization: pickPreferredEntityName(target.organization, inc.organization),
        role: inc.role || target.role,
        location: inc.location || target.location || "",
        period: inc.period || target.period,
        highlights:
          inc.highlights.length > 0
            ? mergeUniqueStrings(target.highlights, inc.highlights, 8)
            : target.highlights,
      };
    } else if (merged.length < 15) {
      merged.push({
        id: makeInterviewEntryId("org", idx),
        organization: inc.organization,
        role: inc.role,
        location: inc.location,
        period: inc.period,
        highlights: inc.highlights.length > 0 ? inc.highlights : [""],
      });
    }
  }

  return merged;
}

/**
 * Merges a structured AI interview patch into the user's current CvDocument without destroying
 * existing populated fields or sections that were not discussed in the interview.
 */
export function mergeInterviewPatchIntoCv(
  currentDoc: CvDocument,
  patch: InterviewDraftPatch
): CvDocument {
  const safeEmail = sanitizeOptionalEmail(patch.contact?.email);
  const safeLinkedin = sanitizeOptionalUrl(patch.contact?.linkedin);
  const safePortfolio = sanitizeOptionalUrl(patch.contact?.portfolio);

  const nextContact = {
    email: safeEmail || currentDoc.contact.email,
    phone: patch.contact?.phone?.trim() || currentDoc.contact.phone,
    location: patch.contact?.location?.trim() || currentDoc.contact.location,
    linkedin: safeLinkedin || currentDoc.contact.linkedin || "",
    portfolio: safePortfolio || currentDoc.contact.portfolio || "",
  };

  const nextExperiences = patch.experiences
    ? mergeExperiences(currentDoc.experiences, patch.experiences)
    : currentDoc.experiences;

  const nextProjects = patch.projects
    ? mergeProjects(currentDoc.projects ?? [], patch.projects)
    : (currentDoc.projects ?? []);

  const nextEducations = patch.educations
    ? mergeEducations(currentDoc.educations, patch.educations)
    : currentDoc.educations;

  const nextOrganizations = patch.organizations
    ? mergeOrganizations(currentDoc.organizations, patch.organizations)
    : currentDoc.organizations;

  const nextSkills =
    patch.skills && patch.skills.length > 0
      ? mergeUniqueStrings(currentDoc.skills, patch.skills, 40)
      : currentDoc.skills;

  const nextCertifications =
    patch.certifications && patch.certifications.length > 0
      ? mergeUniqueStrings(currentDoc.certifications, patch.certifications, 20)
      : currentDoc.certifications;

  // Automatically unhide sections that the user explicitly filled during the interview
  const hiddenSet = new Set(currentDoc.hiddenSections ?? []);
  if (patch.summary?.trim()) hiddenSet.delete("summary");
  if (patch.experiences && patch.experiences.length > 0) hiddenSet.delete("experiences");
  if (patch.projects && patch.projects.length > 0) hiddenSet.delete("projects");
  if (patch.educations && patch.educations.length > 0) hiddenSet.delete("educations");
  if (patch.organizations && patch.organizations.length > 0) hiddenSet.delete("organizations");
  if (patch.skills && patch.skills.length > 0) hiddenSet.delete("skills");
  if (patch.certifications && patch.certifications.length > 0) hiddenSet.delete("certifications");

  return {
    ...currentDoc,
    templateId: "harvard",
    fullName: patch.fullName?.trim() || currentDoc.fullName,
    headline: patch.headline?.trim() || currentDoc.headline,
    contact: nextContact,
    summary: patch.summary?.trim() || currentDoc.summary,
    experiences: nextExperiences,
    projects: nextProjects,
    educations: nextEducations,
    organizations: nextOrganizations,
    skills: nextSkills,
    certifications: nextCertifications,
    hiddenSections: Array.from(hiddenSet),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Filters a finalized AI interview patch down to only the section keys selected by the user
 * in the Finalize Preview checklist.
 */
export function filterInterviewPatchBySections(
  patch: InterviewDraftPatch,
  selectedSections: readonly InterviewPatchSectionKey[]
): InterviewDraftPatch {
  const allowed = new Set<InterviewPatchSectionKey>(selectedSections);
  const filtered: InterviewDraftPatch = {};

  if (allowed.has("profile")) {
    if (patch.fullName !== undefined) filtered.fullName = patch.fullName;
    if (patch.headline !== undefined) filtered.headline = patch.headline;
  }
  if (allowed.has("contact") && patch.contact !== undefined) {
    filtered.contact = patch.contact;
  }
  if (allowed.has("summary") && patch.summary !== undefined) {
    filtered.summary = patch.summary;
  }
  if (allowed.has("experiences") && patch.experiences !== undefined) {
    filtered.experiences = patch.experiences;
  }
  if (allowed.has("projects") && patch.projects !== undefined) {
    filtered.projects = patch.projects;
  }
  if (allowed.has("educations") && patch.educations !== undefined) {
    filtered.educations = patch.educations;
  }
  if (allowed.has("organizations") && patch.organizations !== undefined) {
    filtered.organizations = patch.organizations;
  }
  if (allowed.has("skills") && patch.skills !== undefined) {
    filtered.skills = patch.skills;
  }
  if (allowed.has("certifications") && patch.certifications !== undefined) {
    filtered.certifications = patch.certifications;
  }

  return filtered;
}

/**
 * Generates human-readable Indonesian summary items describing what will be filled or updated
 * when the user clicks "Terapkan ke Lembar CV".
 */
export function summarizeInterviewPatch(
  patch: InterviewDraftPatch,
  currentDoc?: CvDocument
): InterviewChangeSummaryItem[] {
  const items: InterviewChangeSummaryItem[] = [];

  const profileParts = [
    patch.fullName?.trim() ? `Nama: ${patch.fullName.trim()}` : null,
    patch.headline?.trim() ? `Headline: ${patch.headline.trim()}` : null,
  ].filter(Boolean);
  if (profileParts.length > 0) {
    const hasExistingProfile = Boolean(currentDoc?.fullName.trim() || currentDoc?.headline.trim());
    items.push({
      key: "profile",
      section: "Identitas",
      detail: profileParts.join(" · "),
      status: currentDoc && !hasExistingProfile ? "baru" : "diperbarui",
    });
  }

  if (patch.contact) {
    const filledContacts = [
      patch.contact.location?.trim() ? "Lokasi" : null,
      patch.contact.phone?.trim() ? "Telepon" : null,
      sanitizeOptionalEmail(patch.contact.email) ? "Email" : null,
      sanitizeOptionalUrl(patch.contact.linkedin) ? "LinkedIn" : null,
      sanitizeOptionalUrl(patch.contact.portfolio) ? "Portofolio" : null,
    ].filter(Boolean);
    if (filledContacts.length > 0) {
      const hasExistingContact = Boolean(
        currentDoc &&
        (currentDoc.contact.email.trim() ||
          currentDoc.contact.phone.trim() ||
          currentDoc.contact.location.trim())
      );
      items.push({
        key: "contact",
        section: "Kontak",
        detail: filledContacts.join(", "),
        status: currentDoc && !hasExistingContact ? "baru" : "diperbarui",
      });
    }
  }

  if (patch.summary?.trim()) {
    items.push({
      key: "summary",
      section: "Ringkasan Profil",
      detail: `${patch.summary.trim().length} karakter dari hasil wawancara`,
      status: currentDoc && !currentDoc.summary.trim() ? "baru" : "diperbarui",
    });
  }

  const validExps = (patch.experiences ?? []).filter((e) =>
    Boolean(e.company || e.role || e.highlights.length > 0)
  );
  if (validExps.length > 0) {
    const hasExistingExps = Boolean(currentDoc?.experiences.some(hasExperienceContent));
    items.push({
      key: "experiences",
      section: "Pengalaman Kerja",
      detail: `${validExps.length} entri disusun`,
      status: currentDoc && !hasExistingExps ? "baru" : "diperbarui",
    });
  }

  const validProjs = (patch.projects ?? []).filter((p) =>
    Boolean(p.name || p.role || p.highlights.length > 0)
  );
  if (validProjs.length > 0) {
    const hasExistingProjs = Boolean((currentDoc?.projects ?? []).some(hasProjectContent));
    items.push({
      key: "projects",
      section: "Proyek",
      detail: `${validProjs.length} proyek disusun`,
      status: currentDoc && !hasExistingProjs ? "baru" : "diperbarui",
    });
  }

  const validEdus = (patch.educations ?? []).filter((e) =>
    Boolean(e.institution || e.degree || e.fieldOfStudy)
  );
  if (validEdus.length > 0) {
    const hasExistingEdus = Boolean(currentDoc?.educations.some(hasEducationContent));
    items.push({
      key: "educations",
      section: "Pendidikan",
      detail: `${validEdus.length} riwayat pendidikan`,
      status: currentDoc && !hasExistingEdus ? "baru" : "diperbarui",
    });
  }

  const validOrgs = (patch.organizations ?? []).filter((o) =>
    Boolean(o.organization || o.role || o.highlights.length > 0)
  );
  if (validOrgs.length > 0) {
    const hasExistingOrgs = Boolean(currentDoc?.organizations.some(hasOrganizationContent));
    items.push({
      key: "organizations",
      section: "Organisasi",
      detail: `${validOrgs.length} entri disusun`,
      status: currentDoc && !hasExistingOrgs ? "baru" : "diperbarui",
    });
  }

  if ((patch.skills ?? []).length > 0) {
    items.push({
      key: "skills",
      section: "Keahlian",
      detail: `${patch.skills!.length} keahlian ditambahkan`,
      status: currentDoc && currentDoc.skills.length === 0 ? "baru" : "diperbarui",
    });
  }

  if ((patch.certifications ?? []).length > 0) {
    items.push({
      key: "certifications",
      section: "Sertifikasi",
      detail: `${patch.certifications!.length} sertifikasi ditambahkan`,
      status: currentDoc && currentDoc.certifications.length === 0 ? "baru" : "diperbarui",
    });
  }

  return items;
}
