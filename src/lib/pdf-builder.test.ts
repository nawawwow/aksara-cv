// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SAMPLE_CV_DRAFTS } from "./cv-fixtures";
import { buildCvPdfBuffer, normalizePdfText, sanitizePdfDownloadFilename } from "./pdf-builder";

async function extractPdfPages(buffer: Buffer): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= doc.numPages; p += 1) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    pages.push(text);
  }
  return pages;
}

describe("sanitizePdfDownloadFilename", () => {
  it("normalizes Indonesian names into safe ASCII Pure Harvard PDF filenames", () => {
    expect(sanitizePdfDownloadFilename("Raka Pratama")).toBe("Raka-Pratama-Harvard-CV.pdf");
    expect(sanitizePdfDownloadFilename("../../../etc/passwd")).toBe("AksaraCV-Harvard.pdf");
    expect(sanitizePdfDownloadFilename("   ")).toBe("AksaraCV-Harvard.pdf");
  });
});

describe("buildCvPdfBuffer (Pure Harvard Vector PDF)", () => {
  it("generates an ATS-readable 1-page vector PDF with embedded Source Serif 4 for sample CV", async () => {
    const doc = SAMPLE_CV_DRAFTS[0]!;
    const buffer = await buildCvPdfBuffer(doc);

    expect(buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(buffer.byteLength).toBeGreaterThan(5000);

    const pages = await extractPdfPages(buffer);
    expect(pages.length).toBe(1);
    const text = pages[0]!;
    expect(text).toContain("RAKA PRATAMA");
    expect(text).toContain("PENGALAMAN KERJA");
    expect(text).toContain("PROYEK");
    expect(text).toContain("IPK: 3.74/4.00");
    expect(text).toContain("TypeScript, Next.js, React");
    expect(text).not.toContain("Vitest.");
  });

  it("respects custom sectionOrder, English locale, and hidden sections in the exported PDF", async () => {
    const doc = {
      ...SAMPLE_CV_DRAFTS[0]!,
      cvLocale: "en" as const,
      sectionOrder: [
        "educations" as const,
        "skills" as const,
        "experiences" as const,
        "projects" as const,
        "summary" as const,
        "organizations" as const,
        "certifications" as const,
      ],
      hiddenSections: ["organizations" as const],
    };

    const buffer = await buildCvPdfBuffer(doc);
    const [text] = await extractPdfPages(buffer);

    const eduIdx = text!.indexOf("EDUCATION");
    const skillsIdx = text!.indexOf("SKILLS");
    const expIdx = text!.indexOf("WORK EXPERIENCE");
    const summaryIdx = text!.indexOf("PROFESSIONAL SUMMARY");

    expect(eduIdx).toBeGreaterThan(-1);
    expect(skillsIdx).toBeGreaterThan(eduIdx);
    expect(expIdx).toBeGreaterThan(skillsIdx);
    expect(summaryIdx).toBeGreaterThan(expIdx);
    expect(text).not.toContain("LEADERSHIP & ORGANIZATIONS");
    expect(text).toContain("GPA: 3.74/4.00");
  });

  it("paginates multi-page dense CV cleanly onto 2 A4 pages without losing any content", async () => {
    const base = SAMPLE_CV_DRAFTS[0]!;
    const denseDoc = {
      ...base,
      experiences: [
        ...base.experiences,
        {
          id: "exp-extra-1",
          company: "PT Inovasi Teknologi Nusantara 3",
          location: "Bandung, Indonesia",
          role: "Senior Frontend Architect",
          period: "Jan 2020 – Des 2021",
          highlights: [
            "Merancang ulang sistem desain komponen lintas 6 produk internal menggunakan TypeScript dan React sehingga mempercepat rilis fitur sebesar 40%.",
            "Meningkatkan skor Lighthouse Performance dari 62 menjadi 96 melalui optimasi bundle splitting, caching HTTP, dan lazy hydration.",
            "Membimbing 5 engineer junior dalam praktik pengujian otomatis Vitest dan Playwright serta code review mingguan.",
          ],
        },
        {
          id: "exp-extra-2",
          company: "PT Inovasi Teknologi Nusantara 4",
          location: "Bandung, Indonesia",
          role: "Senior Frontend Architect",
          period: "Jan 2018 – Des 2019",
          highlights: [
            "Merancang ulang sistem desain komponen lintas 6 produk internal menggunakan TypeScript dan React sehingga mempercepat rilis fitur sebesar 40%.",
            "Meningkatkan skor Lighthouse Performance dari 62 menjadi 96 melalui optimasi bundle splitting, caching HTTP, dan lazy hydration.",
            "Membimbing 5 engineer junior dalam praktik pengujian otomatis Vitest dan Playwright serta code review mingguan.",
          ],
        },
      ],
    };

    const buffer = await buildCvPdfBuffer(denseDoc);
    const pages = await extractPdfPages(buffer);

    expect(pages.length).toBe(2);
    expect(pages[0]).toContain("RAKA PRATAMA");
    expect(pages[1]).toContain("SERTIFIKASI & LISENSI");
  });

  it("transliterates non-Latin-1 Unicode symbols cleanly instead of dropping glyphs in exported PDF", async () => {
    expect(normalizePdfText("EN↔ID · A → B ← C · ≥95% · ≤16ms · ★Top")).toBe(
      "EN/ID · A -> B <- C · >=95% · <=16ms · *Top"
    );

    const base = SAMPLE_CV_DRAFTS[0]!;
    const unicodeDoc = {
      ...base,
      headline: "Full-Stack Engineer · EN↔ID Localization",
      summary: "Delivered ≤16ms render latency and ≥99.9% uptime across Web → Mobile pipelines.",
      projects: [
        {
          id: "proj-unicode",
          name: "AksaraCV — EN↔ID Translator",
          role: "Lead Engineer",
          context: "★ Flagship",
          period: "2025 – Present",
          highlights: [
            "Built EN↔ID structured translator achieving ≥95% ATS retention and latency ≤50ms (API → UI).",
          ],
        },
      ],
    };

    const buffer = await buildCvPdfBuffer(unicodeDoc);
    const [text] = await extractPdfPages(buffer);

    expect(text).toContain("EN/ID Localization");
    expect(text).toContain("<=16ms");
    expect(text).toContain(">=99.9%");
    expect(text).toContain("Web -> Mobile");
    expect(text).toContain("* Flagship");
    expect(text).toContain(">=95% ATS retention");
    expect(text).not.toContain("ENID");
  });
});
