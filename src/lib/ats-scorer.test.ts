import { describe, expect, it } from "vitest";
import {
  INDONESIAN_ACTION_VERBS,
  evaluateAtsScore,
  extractKeywordsFromJobDescription,
} from "./ats-scorer";
import { SAMPLE_CV_DRAFTS, createEmptyCvDraft } from "./cv-fixtures";

describe("extractKeywordsFromJobDescription", () => {
  it("extracts technical and role keywords while filtering Indonesian and English stopwords", () => {
    const jd =
      "Dibutuhkan Frontend Engineer yang menguasai Next.js, TypeScript, Tailwind CSS, dan REST API untuk membangun aplikasi web.";
    const keywords = extractKeywordsFromJobDescription(jd);

    const lower = keywords.map((k) => k.toLowerCase());
    expect(lower).toContain("next.js");
    expect(lower).toContain("typescript");
    expect(lower).toContain("tailwind");
    expect(lower).not.toContain("yang");
    expect(lower).not.toContain("dan");
    expect(lower).not.toContain("untuk");
  });
});

describe("evaluateAtsScore", () => {
  it("gives a high score and matches all keywords for a strong Indonesian Software Engineer CV", () => {
    const sample = SAMPLE_CV_DRAFTS[0]!;
    const result = evaluateAtsScore(
      sample,
      "Dibutuhkan Frontend Engineer menguasai Next.js, TypeScript, dan Tailwind CSS"
    );

    expect(result.score).toBeGreaterThanOrEqual(85);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.matchedKeywords.map((k) => k.toLowerCase())).toEqual(
      expect.arrayContaining(["next.js", "typescript", "tailwind"])
    );
    expect(result.missingKeywords).toEqual([]);
    expect(result.warnings.filter((w) => w.severity === "error")).toEqual([]);
  });

  it("identifies missing keywords when job description requires unmentioned technologies", () => {
    const sample = SAMPLE_CV_DRAFTS[0]!;
    const result = evaluateAtsScore(
      sample,
      "Dicari Backend Engineer dengan pengalaman Docker, Kubernetes, dan GraphQL"
    );

    const missingLower = result.missingKeywords.map((k) => k.toLowerCase());
    expect(missingLower).toEqual(expect.arrayContaining(["docker", "kubernetes", "graphql"]));
    expect(
      result.warnings.some((w) => w.severity === "warn" && /kata kunci/i.test(w.message))
    ).toBe(true);
  });

  it("warns on empty or minimal CV drafts without metrics or experience", () => {
    const emptyDraft = createEmptyCvDraft({
      fullName: "Budi",
      summary: "",
      experiences: [],
      educations: [],
      skills: [],
    });

    const result = evaluateAtsScore(emptyDraft);
    expect(result.score).toBeLessThan(40);
    expect(result.warnings.some((w) => w.severity === "error")).toBe(true);
    expect(result.warnings.some((w) => /pengalaman|keahlian|metrik/i.test(w.message))).toBe(true);
  });

  it("supports raw plain-text CV input for /cek-ats and flags unreadable/scanned PDF text", () => {
    const scannedResult = evaluateAtsScore("   ", "Admin Operasional Excel");
    expect(scannedResult.score).toBeLessThan(20);
    expect(
      scannedResult.warnings.some((w) => w.severity === "error" && /teks/i.test(w.message))
    ).toBe(true);

    const rawText = `
      Raka Pratama
      raka@example.com | +62 812 3456 7890 | Jakarta
      Ringkasan Profil
      Frontend Engineer dengan pengalaman membangun aplikasi Next.js dan TypeScript.
      Pengalaman Kerja
      Frontend Developer - PT Digital (2024 - Sekarang)
      - Meningkatkan kecepatan halaman sebesar 40% dengan optimasi React dan Tailwind CSS.
      Pendidikan
      S1 Teknik Informatika - ITB (2018 - 2022)
      Keahlian
      TypeScript, Next.js, React, Tailwind CSS
    `;
    const rawResult = evaluateAtsScore(rawText, "Menguasai TypeScript, Next.js, Tailwind CSS");
    expect(rawResult.score).toBeGreaterThanOrEqual(70);
    expect(rawResult.matchedKeywords.map((k) => k.toLowerCase())).toEqual(
      expect.arrayContaining(["typescript", "next.js", "tailwind"])
    );
  });

  it("adds an informational ATS warning when a profile photo is active in modern-ats", () => {
    const withPhoto = {
      ...SAMPLE_CV_DRAFTS[2]!,
      templateId: "modern-ats" as const,
      photoDataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ",
    };
    const result = evaluateAtsScore(withPhoto);
    expect(
      result.warnings.some((w) => w.severity === "warn" && /foto profil/i.test(w.message))
    ).toBe(true);
  });

  it("exports Indonesian action verbs list starting with strong imperative/me- verbs", () => {
    expect(INDONESIAN_ACTION_VERBS.length).toBeGreaterThanOrEqual(15);
    expect(INDONESIAN_ACTION_VERBS).toContain("mengembangkan");
    expect(INDONESIAN_ACTION_VERBS).toContain("meningkatkan");
  });
});
