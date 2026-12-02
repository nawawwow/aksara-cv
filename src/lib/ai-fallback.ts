import type { CvLocale } from "./cv-schema";

export type LocalRewriteSection = "experiences" | "projects" | "organizations";
export type LocalRewriteMode = "balanced" | "concise_one_line" | "star_impact" | "keyword_align";

export interface BulletRewriteInput {
  role: string;
  rawText: string;
  targetKeywords?: string[];
  cvLocale?: CvLocale;
  section?: LocalRewriteSection;
  mode?: LocalRewriteMode;
}

const ID_WEAK_STARTER_REPLACEMENTS: Array<[RegExp, string]> = [
  [/^(mengurus|ngurus)\b/i, "Mengelola"],
  [/^(membantu|bantu)\b/i, "Mengoptimalkan"],
  [/^(mengerjakan|ngerjain)\b/i, "Menyelesaikan"],
  [/^(membuat|bikin)\b/i, "Mengembangkan"],
  [/^(ikut|terlibat(?:\s+dalam)?)\b/i, "Mengkoordinasikan"],
  [/^(bertanggung jawab(?:\s+atas)?)\b/i, "Memimpin"],
  [/^(melakukan)\b/i, "Melaksanakan"],
  [/^(menyediakan)\b/i, "Mengimplementasikan"],
];

const EN_WEAK_STARTER_REPLACEMENTS: Array<[RegExp, string]> = [
  [/^(responsible\s+for)\b/i, "Led"],
  [/^(helped(?:\s+to|\s+with)?)\b/i, "Streamlined"],
  [/^(assisted(?:\s+in|\s+with)?)\b/i, "Supported and optimized"],
  [/^(worked\s+on)\b/i, "Developed"],
  [/^(made)\b/i, "Built"],
  [/^(did)\b/i, "Executed"],
  [/^(involved\s+in)\b/i, "Coordinated"],
  [/^(handled)\b/i, "Managed"],
];

function stripTrailingPeriod(text: string): string {
  return text.trim().replace(/[.]+$/, "");
}

function clampConcise(text: string, maxChars = 115): string {
  if (text.length <= maxChars) return text;
  const sliced = text.slice(0, maxChars - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  const clean = lastSpace > 60 ? sliced.slice(0, lastSpace) : sliced;
  return `${clean.replace(/[,;:\s-]+$/, "")}.`;
}

function strengthenOpeningVerb(text: string, locale: CvLocale): string {
  const cleaned = stripTrailingPeriod(text.replace(/\s+/g, " "));
  const replacements =
    locale === "en" ? EN_WEAK_STARTER_REPLACEMENTS : ID_WEAK_STARTER_REPLACEMENTS;

  for (const [pattern, replacement] of replacements) {
    if (pattern.test(cleaned)) {
      return cleaned.replace(pattern, replacement);
    }
  }

  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  if (locale === "en") {
    if (
      /^(Led|Built|Developed|Engineered|Designed|Reduced|Increased|Managed|Optimized|Implemented|Integrated|Shipped|Scaled|Spearheaded|Delivered|Automated|Architected|Directed|Coordinated|Resolved|Maintained)\b/i.test(
        capitalized
      )
    ) {
      return capitalized;
    }
    return `Engineered ${cleaned.charAt(0).toLowerCase()}${cleaned.slice(1)}`;
  }

  if (/^(Me|Mem|Men|Meng|Meny|Ber)/i.test(capitalized)) {
    return capitalized;
  }
  return `Mengelola ${cleaned.charAt(0).toLowerCase()}${cleaned.slice(1)}`;
}

/**
 * Generates deterministic locale-aware ATS bullet suggestions when no Gemini API key is configured.
 */
export function buildLocalBulletSuggestions(input: BulletRewriteInput): string[] {
  const locale: CvLocale = input.cvLocale ?? "id";
  const mode: LocalRewriteMode = input.mode ?? "balanced";
  const normalizedRaw = stripTrailingPeriod(input.rawText.replace(/\s+/g, " "));
  const hasMetric = /\d/.test(normalizedRaw);
  const roleLabel = input.role.trim();

  const missingKeywords = (input.targetKeywords ?? [])
    .map((kw) => kw.trim())
    .filter((kw) => kw.length > 1 && !normalizedRaw.toLowerCase().includes(kw.toLowerCase()))
    .slice(0, 2);

  const primaryVerbText = strengthenOpeningVerb(normalizedRaw, locale);
  const baseLower = primaryVerbText.charAt(0).toLowerCase() + primaryVerbText.slice(1);

  if (locale === "en") {
    const keywordSuffix =
      missingKeywords.length > 0 ? ` leveraging ${missingKeywords.join(" and ")}` : "";

    if (mode === "concise_one_line") {
      const s1 = clampConcise(
        hasMetric
          ? `${primaryVerbText}${keywordSuffix}.`
          : `${primaryVerbText}, improving efficiency by [X]%.`
      );
      const s2 = clampConcise(
        `Streamlined ${baseLower}${keywordSuffix} to meet ${roleLabel} targets.`
      );
      return [s1, s2];
    }

    if (mode === "star_impact") {
      const s1 = hasMetric
        ? `${primaryVerbText} as ${roleLabel}, achieving measurable gains across team workflows.`
        : `${primaryVerbText}, cutting turnaround time by [X]% across [N]+ deliverables.`;
      const s2 = `Spearheaded ${baseLower}${keywordSuffix}, boosting reliability to [X]% for ${roleLabel} operations.`;
      return [s1, s2];
    }

    if (mode === "keyword_align") {
      const s1 = `${primaryVerbText}${keywordSuffix} to strengthen ${roleLabel} delivery.`;
      const s2 = hasMetric
        ? `Optimized ${baseLower}${keywordSuffix}, sustaining high-impact engineering outcomes.`
        : `Implemented ${baseLower}${keywordSuffix}, accelerating output by [X]%.`;
      return [s1, s2];
    }

    const firstSuggestion = hasMetric
      ? `${primaryVerbText} as ${roleLabel} while upholding production SLA standards.`
      : `${primaryVerbText}, achieving [X]% accuracy across [N]+ deliverables on schedule.`;
    const secondSuggestion = hasMetric
      ? `Optimized ${baseLower}${keywordSuffix} to drive core ${roleLabel} performance targets.`
      : `Coordinated ${roleLabel} initiative (${baseLower})${keywordSuffix}, accelerating workflows by [X]%.`;
    return [firstSuggestion, secondSuggestion];
  }

  const keywordSuffix =
    missingKeywords.length > 0 ? ` dengan memanfaatkan ${missingKeywords.join(" dan ")}` : "";

  if (mode === "concise_one_line") {
    const s1 = clampConcise(
      hasMetric
        ? `${primaryVerbText}${keywordSuffix}.`
        : `${primaryVerbText} dengan efisiensi meningkat [X]%.`
    );
    const s2 = clampConcise(
      `Mengoptimalkan ${baseLower}${keywordSuffix} sesuai target ${roleLabel}.`
    );
    return [s1, s2];
  }

  if (mode === "star_impact") {
    const s1 = hasMetric
      ? `${primaryVerbText} sebagai ${roleLabel} dengan dampak terukur pada target tim.`
      : `${primaryVerbText} sehingga memangkas waktu proses sebesar [X]% pada [N]+ tugas.`;
    const s2 = `Mengoptimalkan ${baseLower}${keywordSuffix} hingga mencapai tingkat akurasi [X]% untuk peran ${roleLabel}.`;
    return [s1, s2];
  }

  if (mode === "keyword_align") {
    const s1 = `${primaryVerbText}${keywordSuffix} untuk mendukung target kinerja ${roleLabel}.`;
    const s2 = hasMetric
      ? `Mengimplementasikan peningkatan (${baseLower})${keywordSuffix} secara terukur.`
      : `Mengembangkan alur kerja (${baseLower})${keywordSuffix} yang mempercepat eksekusi [X]%.`;
    return [s1, s2];
  }

  const firstSuggestion = hasMetric
    ? `${primaryVerbText} sebagai ${roleLabel} sesuai standar SLA tim.`
    : `${primaryVerbText} dengan tingkat akurasi [X]% dan menyelesaikan [N]+ tugas operasional secara tepat waktu.`;
  const secondSuggestion = hasMetric
    ? `Mengoptimalkan proses kerja (${baseLower})${keywordSuffix} guna mendukung target kinerja ${roleLabel}.`
    : `Mengkoordinasikan inisiatif ${roleLabel} (${baseLower})${keywordSuffix} yang mempercepat alur kerja sebesar [X]%.`;

  return [firstSuggestion, secondSuggestion];
}
