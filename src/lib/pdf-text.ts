/**
 * Normalizes and transliterates non-Latin-1 Unicode glyphs that are missing from the
 * embedded `source-serif-4-latin-*.woff` font subset so PDFKit never silently drops
 * characters (e.g. `"EN↔ID"` -> `"EN/ID"`, `"≥95%"` -> `">=95%"`, `"A → B"` -> `"A -> B"`).
 * Preserves standard Latin-1 characters plus supported typographic punctuation (`–`, `—`, `·`, `•`).
 */
export function normalizePdfText(text: string): string {
  if (!text) return "";

  return text
    .normalize("NFC")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/[\u00A0\u2007\u202F]/g, " ")
    .replace(/[↔⇔⇄⇆]/g, "/")
    .replace(/[→⇒➜➔➝⟶]/g, "->")
    .replace(/[←⇐⟵]/g, "<-")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/≠/g, "!=")
    .replace(/≈/g, "~")
    .replace(/±/g, "+/-")
    .replace(/∞/g, "infinity")
    .replace(/[★☆✦✧]/g, "*")
    .replace(/[✓✔☑]/g, "[v]")
    .replace(/[✗✘✕✖]/g, "x")
    .replace(/[▪▫◦▸►▻❖◆◇●○]/g, "-")
    .replace(/…/g, "...")
    .replace(/[‘’‚]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/½/g, "1/2")
    .replace(/¼/g, "1/4")
    .replace(/¾/g, "3/4")
    .replace(/²/g, "2")
    .replace(/³/g, "3")
    .replace(/[^\u0009\u000A\u000D\u0020-\u007E\u00A1-\u00FF\u2013\u2014\u2022]/g, "");
}
