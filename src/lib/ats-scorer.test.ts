import { describe, expect, it } from "vitest";
import {
  ENGLISH_ACTION_VERBS,
  INDONESIAN_ACTION_VERBS,
  evaluateAtsScore,
  extractKeywordsFromJobDescription,
  getAtsScoreVariant,
  startsWithActionVerb,
  stripNonMetricNumbers,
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
  it("gives a high score and matches all keywords for a strong Indonesian Pure Harvard CV", () => {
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

  it("ignores untouched empty starter placeholder entries when evaluating blank drafts", () => {
    const blankDraft = createEmptyCvDraft({
      fullName: "Budi Santoso",
    });

    const result = evaluateAtsScore(blankDraft);
    expect(result.score).toBeLessThan(25);
    expect(result.warnings.some((w) => w.severity === "error")).toBe(true);
  });

  it("includes Projects section content when matching keywords and measuring impact metrics", () => {
    const sample = SAMPLE_CV_DRAFTS[0]!;
    const result = evaluateAtsScore(sample, "Menguasai IndexedDB dan Next.js untuk aplikasi POS");

    expect(result.matchedKeywords.map((k) => k.toLowerCase())).toContain("indexeddb");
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

  it("exports Indonesian action verbs list starting with strong imperative/me- verbs and rejects weak verbs", () => {
    expect(INDONESIAN_ACTION_VERBS.length).toBeGreaterThanOrEqual(25);
    expect(INDONESIAN_ACTION_VERBS).toContain("mengembangkan");
    expect(INDONESIAN_ACTION_VERBS).toContain("meningkatkan");
    expect(INDONESIAN_ACTION_VERBS).toContain("mengintegrasikan");
    expect(INDONESIAN_ACTION_VERBS).toContain("menerapkan");
    expect(INDONESIAN_ACTION_VERBS).not.toContain("melakukan");
    expect(INDONESIAN_ACTION_VERBS).not.toContain("menyediakan");

    const strongCv = {
      ...structuredClone(SAMPLE_CV_DRAFTS[0]!),
      experiences: [
        {
          id: "exp-1",
          company: "PT Inovasi",
          role: "Software Engineer",
          location: "Jakarta",
          period: "2024 - Sekarang",
          highlights: [
            "Mengintegrasikan Google Gemini API untuk 500+ pengguna aktif harian.",
            "Menerapkan pengujian otomatis Playwright dan Vitest dengan 113 skenario lulus.",
          ],
        },
      ],
      projects: [],
      organizations: [],
    };
    const strongResult = evaluateAtsScore(strongCv);
    expect(strongResult.breakdown.actionVerbs).toBe(15);

    const weakCv = {
      ...strongCv,
      experiences: [
        {
          ...strongCv.experiences[0]!,
          highlights: [
            "Melakukan riset fitur harian untuk tim.",
            "Menyediakan laporan rutin setiap minggu.",
          ],
        },
      ],
    };
    const weakResult = evaluateAtsScore(weakCv);
    expect(weakResult.breakdown.actionVerbs).toBe(0);
  });

  it("maps ATS score thresholds consistently via getAtsScoreVariant and filters 'membutuhkan' stopword", () => {
    expect(getAtsScoreVariant(80)).toBe("pass");
    expect(getAtsScoreVariant(79)).toBe("warn");
    expect(getAtsScoreVariant(60)).toBe("warn");
    expect(getAtsScoreVariant(59)).toBe("error");

    const kws = extractKeywordsFromJobDescription(
      "Perusahaan membutuhkan Backend Engineer yang menguasai PostgreSQL dan Docker"
    );
    expect(kws).not.toContain("membutuhkan");
    expect(kws).toContain("PostgreSQL");
  });

  it("enforces leading action verbs, expands English/Indonesian leadership verbs, and rejects mid-sentence passive verbs", () => {
    expect(ENGLISH_ACTION_VERBS).toEqual(
      expect.arrayContaining([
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
      ])
    );
    expect(INDONESIAN_ACTION_VERBS).toEqual(
      expect.arrayContaining([
        "mendirikan",
        "merintis",
        "memelihara",
        "menghilangkan",
        "mengarahkan",
      ])
    );

    expect(startsWithActionVerb("Shipped zero-downtime migration for 12 services.")).toBe(true);
    expect(startsWithActionVerb("Successfully scaled checkout throughput by 3x.")).toBe(true);
    expect(startsWithActionVerb("Berhasil meningkatkan konversi sebesar 22%.")).toBe(true);
    // Passive bullets with a strong verb buried mid-sentence must NOT pass
    expect(startsWithActionVerb("Responsible for maintaining features that we developed.")).toBe(
      false
    );
    expect(startsWithActionVerb("Bertanggung jawab atas modul yang dikembangkan tim.")).toBe(false);
    expect(startsWithActionVerb("Was involved in an app built for internal staff.")).toBe(false);
  });

  it("filters software version and product numbers from impact metrics while preserving genuine metrics", () => {
    const versionOnly = stripNonMetricNumbers(
      "Built frontend with React 19, Next.js 16, Zod v4, Web3, Win32, and X-Plane 12 plugin."
    );
    expect(versionOnly).not.toMatch(/\d/);

    const versionOnlyCv = {
      ...structuredClone(SAMPLE_CV_DRAFTS[0]!),
      experiences: [
        {
          id: "exp-ver",
          company: "PT Versi",
          role: "Frontend Engineer",
          location: "Jakarta",
          period: "2024 – Present",
          highlights: [
            "Built modern portal with React 19, Next.js 16, Zod v4, and Win32 SDK.",
            "Maintained X-Plane 12 telemetry bridge for Web3 clients.",
          ],
        },
      ],
      projects: [],
      organizations: [],
    };
    expect(evaluateAtsScore(versionOnlyCv).breakdown.impactMetrics).toBe(0);

    const genuineMetricCv = {
      ...versionOnlyCv,
      experiences: [
        {
          ...versionOnlyCv.experiences[0]!,
          highlights: [
            "Engineered WebGL viewport rendering at 60 FPS with <16ms frame latency across 500+ users.",
            "Reduced cloud spend by $12,000 annually while cutting API latency by 45%.",
          ],
        },
      ],
    };
    expect(evaluateAtsScore(genuineMetricCv).breakdown.impactMetrics).toBe(20);
  });

  it("extracts high-signal technical bigrams and slash compounds while filtering English/Indonesian JD filler words", () => {
    const jd =
      "We are looking for a strong remote/hybrid candidate skilled in building, developing, and maintaining scalable solutions of Machine Learning, Next.js, REST API, CI/CD, Tailwind CSS, and Unit Testing. Responsibilities include collaborating within teams as a bonus.";
    const kws = extractKeywordsFromJobDescription(jd);
    const lower = kws.map((k) => k.toLowerCase());

    expect(lower).toContain("machine learning");
    expect(lower).toContain("rest api");
    expect(lower).toContain("tailwind css");
    expect(lower).toContain("unit testing");
    expect(lower).toContain("ci/cd");
    expect(lower).toContain("next.js");
    // Filler stopwords excluded
    for (const filler of [
      "build",
      "develop",
      "maintain",
      "collaborate",
      "across",
      "within",
      "strong",
      "bonus",
      "hybrid",
      "remote",
      "candidate",
      "responsibilities",
      "skilled",
      "in",
      "of",
    ]) {
      expect(lower).not.toContain(filler);
    }
  });
});
