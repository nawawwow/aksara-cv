export interface BulletRewriteInput {
  role: string;
  rawText: string;
  targetKeywords?: string[];
}

const WEAK_STARTER_REPLACEMENTS: Array<[RegExp, string]> = [
  [/^(mengurus|ngurus)\b/i, "Mengelola"],
  [/^(membantu|bantu)\b/i, "Mendukung dan mengoptimalkan"],
  [/^(mengerjakan|ngerjain)\b/i, "Melaksanakan"],
  [/^(membuat|bikin)\b/i, "Mengembangkan"],
  [/^(ikut|terlibat)\b/i, "Berkontribusi aktif dalam"],
  [/^(bertanggung jawab atas)\b/i, "Memimpin pengelolaan"],
];

function stripTrailingPeriod(text: string): string {
  return text.trim().replace(/[.]+$/, "");
}

function strengthenOpeningVerb(text: string, fallbackVerb: string): string {
  const cleaned = stripTrailingPeriod(text.replace(/\s+/g, " "));
  for (const [pattern, replacement] of WEAK_STARTER_REPLACEMENTS) {
    if (pattern.test(cleaned)) {
      return cleaned.replace(pattern, replacement);
    }
  }
  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  if (/^(Me|Mem|Men|Meng|Meny|Ber|Di|Led|Built|Developed|Managed)/i.test(capitalized)) {
    return capitalized;
  }
  return `${fallbackVerb} ${cleaned.charAt(0).toLowerCase()}${cleaned.slice(1)}`;
}

/**
 * Generates deterministic Indonesian ATS bullet suggestions when no Gemini API key is configured.
 */
export function buildLocalBulletSuggestions(input: BulletRewriteInput): string[] {
  const normalizedRaw = stripTrailingPeriod(input.rawText.replace(/\s+/g, " "));
  const hasMetric = /\d/.test(normalizedRaw);
  const roleLabel = input.role.trim();

  const missingKeywords = (input.targetKeywords ?? [])
    .map((kw) => kw.trim())
    .filter((kw) => kw.length > 1 && !normalizedRaw.toLowerCase().includes(kw.toLowerCase()))
    .slice(0, 2);

  const primaryVerbText = strengthenOpeningVerb(normalizedRaw, "Mengelola");
  const firstSuggestion = hasMetric
    ? `${primaryVerbText} sebagai ${roleLabel} sesuai standar SLA tim.`
    : `${primaryVerbText} dengan tingkat akurasi [X]% dan menyelesaikan [N]+ tugas operasional secara tepat waktu.`;

  const baseLower = primaryVerbText.charAt(0).toLowerCase() + primaryVerbText.slice(1);
  const keywordSuffix =
    missingKeywords.length > 0 ? ` dengan memanfaatkan ${missingKeywords.join(" dan ")}` : "";
  const secondSuggestion = hasMetric
    ? `Mengoptimalkan proses kerja (${baseLower})${keywordSuffix} guna mendukung target kinerja ${roleLabel}.`
    : `Mengkoordinasikan inisiatif ${roleLabel} (${baseLower})${keywordSuffix} yang mempercepat alur kerja sebesar [X]%.`;

  return [firstSuggestion, secondSuggestion];
}
