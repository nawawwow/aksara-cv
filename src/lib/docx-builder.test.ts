// @vitest-environment node
import { inflateRawSync } from "node:zlib";
import mammoth from "mammoth";
import { describe, expect, it } from "vitest";
import { SAMPLE_CV_DRAFTS } from "./cv-fixtures";
import { buildCvDocxBuffer, sanitizeDownloadFilename } from "./docx-builder";

/**
 * Minimal ZIP entry reader using Node's built-in zlib so tests can inspect raw OOXML parts
 * without adding third-party ZIP dependencies.
 */
function readZipEntryUtf8(zipBuffer: Buffer, targetName: string): string {
  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  for (let i = zipBuffer.length - 22; i >= Math.max(0, zipBuffer.length - 65558); i -= 1) {
    if (zipBuffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error("Invalid ZIP archive: EOCD not found");

  const cdEntries = zipBuffer.readUInt16LE(eocdOffset + 10);
  let cdOffset = zipBuffer.readUInt32LE(eocdOffset + 16);

  for (let idx = 0; idx < cdEntries; idx += 1) {
    if (zipBuffer.readUInt32LE(cdOffset) !== 0x02014b50) break;
    const compressionMethod = zipBuffer.readUInt16LE(cdOffset + 10);
    const compressedSize = zipBuffer.readUInt32LE(cdOffset + 20);
    const fileNameLength = zipBuffer.readUInt16LE(cdOffset + 28);
    const extraLength = zipBuffer.readUInt16LE(cdOffset + 30);
    const commentLength = zipBuffer.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = zipBuffer.readUInt32LE(cdOffset + 42);
    const fileName = zipBuffer.toString("utf8", cdOffset + 46, cdOffset + 46 + fileNameLength);

    if (fileName === targetName) {
      const localNameLen = zipBuffer.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = zipBuffer.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const compressed = zipBuffer.subarray(dataStart, dataStart + compressedSize);
      const raw = compressionMethod === 8 ? inflateRawSync(compressed) : compressed;
      return raw.toString("utf8");
    }

    cdOffset += 46 + fileNameLength + extraLength + commentLength;
  }

  throw new Error(`ZIP entry not found: ${targetName}`);
}

describe("sanitizeDownloadFilename", () => {
  it("normalizes Indonesian names into safe ASCII Pure Harvard filenames", () => {
    expect(sanitizeDownloadFilename("Raka Pratama")).toBe("Raka-Pratama-Harvard-CV.docx");
    expect(sanitizeDownloadFilename("../../../etc/passwd")).toBe("AksaraCV-Harvard.docx");
    expect(sanitizeDownloadFilename("   ")).toBe("AksaraCV-Harvard.docx");
  });
});

describe("buildCvDocxBuffer (Pure Harvard 1:1 Parity)", () => {
  it("generates an ATS-safe A4 Pure Harvard DOCX with right tab stops, clickable links, keepNext pagination, and monochrome black text", async () => {
    const doc = SAMPLE_CV_DRAFTS[0]!;
    const buffer = await buildCvDocxBuffer(doc);
    expect(buffer.subarray(0, 2).toString("ascii")).toBe("PK");
    expect(buffer.byteLength).toBeGreaterThan(2000);

    const documentXml = readZipEntryUtf8(buffer, "word/document.xml");
    const relsXml = readZipEntryUtf8(buffer, "word/_rels/document.xml.rels");
    const { value: extractedText } = await mammoth.extractRawText({ buffer });

    // Strict table-free ATS compliance
    expect(documentXml).not.toContain("<w:tbl");

    // Exact A4 page size & 14mm x 15mm margins matching Editor & PDF
    expect(documentXml).toContain('w:w="11906"');
    expect(documentXml).toContain('w:h="16838"');
    expect(documentXml).toContain('w:top="794"');
    expect(documentXml).toContain('w:right="850"');
    expect(documentXml).toContain('w:bottom="794"');
    expect(documentXml).toContain('w:left="850"');

    // Pure Harvard right-aligned tab stops (flush-right metadata without tables or parentheses)
    expect(documentXml).toContain('w:val="right"');
    expect(documentXml).toContain('w:pos="10206"');
    expect(documentXml).toContain("<w:tab/>");

    // Distinct header vs section border space so Word never collapses the header rule
    expect(documentXml).toContain('w:space="8"');
    expect(documentXml).toContain('w:space="2"');

    // Clickable contact hyperlinks (tel:, mailto:, linkedin, portfolio)
    expect(documentXml).toContain("<w:hyperlink");
    expect(relsXml).toContain("tel:+6281288991020");
    expect(relsXml).toContain("mailto:raka.pratama@example.id");
    expect(relsXml).toContain("https://linkedin.com/in/rakapratama");
    expect(relsXml).toContain("https://rakapratama.dev/");

    // Keep-with-next pagination parity preventing orphaned headings & entry headers
    expect(documentXml).toContain("<w:keepNext/>");
    expect(documentXml).toContain("<w:keepLines/>");

    // Pure monochrome #000000 ink (zero gray #111827 or #374151 runs)
    expect(documentXml).not.toContain('w:val="111827"');
    expect(documentXml).not.toContain('w:val="374151"');

    // Exact Education right-meta order (IPK before period, no wrapping parentheses)
    expect(extractedText).toContain("IPK: 3.74/4.00 · 2018 – 2022");
    expect(extractedText).not.toContain("(Jan 2024 – Sekarang)");

    // Skills without an extra trailing period
    expect(extractedText).toContain(
      "TypeScript, Next.js, React, Node.js, Tailwind CSS, PostgreSQL, Playwright, Vitest"
    );
    expect(extractedText).not.toContain("Playwright, Vitest.");
  });

  it("preserves header bottom rule when contacts are empty, multiline summary breaks, and English labels", async () => {
    const doc = {
      ...SAMPLE_CV_DRAFTS[2]!,
      cvLocale: "en" as const,
      contact: {
        location: "",
        phone: "",
        email: "",
        linkedin: "",
        portfolio: "",
      },
      summary: "First summary line.\nSecond summary line.",
      hiddenSections: ["projects" as const, "organizations" as const],
    };

    const buffer = await buildCvDocxBuffer(doc);
    const documentXml = readZipEntryUtf8(buffer, "word/document.xml");
    const { value: extractedText } = await mammoth.extractRawText({ buffer });

    // Header bottom rule still renders on the last header paragraph even without contacts
    expect(documentXml).toContain('w:space="8"');

    // Multiline summary lines preserved as separate paragraphs
    expect(extractedText).toContain("First summary line.");
    expect(extractedText).toContain("Second summary line.");
    expect(extractedText).not.toContain("First summary line. Second summary line.");

    // English headings & hidden sections respected
    expect(extractedText).toContain("EXPERIENCE");
    expect(extractedText).toContain("EDUCATION");
    expect(extractedText).not.toContain("PROJECTS");
    expect(extractedText).not.toContain("LEADERSHIP & ORGANIZATIONS");
  });

  it("exports sections in custom sectionOrder inside the generated OOXML document", async () => {
    const doc = {
      ...SAMPLE_CV_DRAFTS[0]!,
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

    const buffer = await buildCvDocxBuffer(doc);
    const { value: extractedText } = await mammoth.extractRawText({ buffer });

    const eduIdx = extractedText.indexOf("PENDIDIKAN");
    const skillsIdx = extractedText.indexOf("KEAHLIAN");
    const expIdx = extractedText.indexOf("PENGALAMAN KERJA");
    const summaryIdx = extractedText.indexOf("RINGKASAN PROFIL");

    expect(eduIdx).toBeGreaterThan(-1);
    expect(skillsIdx).toBeGreaterThan(eduIdx);
    expect(expIdx).toBeGreaterThan(skillsIdx);
    expect(summaryIdx).toBeGreaterThan(expIdx);
    expect(extractedText).not.toContain("ORGANISASI & KEPEMIMPINAN");
  });
});
