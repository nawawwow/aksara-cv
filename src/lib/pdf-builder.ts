import path from "node:path";
import PDFDocument from "pdfkit";
import {
  getOrderedSectionKeys,
  getSectionLabels,
  sanitizeCvForExport,
  toSafeHref,
  type CvDocument,
} from "./cv-schema";
import { normalizePdfText } from "./pdf-text";

export { normalizePdfText };

/** Exact A4 dimensions and 14mm x 15mm margins in PDF points (1 CSS px at 96 DPI = 0.75 pt). */
const PX_TO_PT = 0.75;
const PAGE_WIDTH_PT = 595.28; // 210mm
const PAGE_HEIGHT_PT = 841.89; // 297mm
const MARGIN_Y_PT = 39.69; // 14mm (~53px)
const MARGIN_X_PT = 42.52; // 15mm (~57px)
const CONTENT_WIDTH_PT = PAGE_WIDTH_PT - MARGIN_X_PT * 2; // 510.24pt (~680px)
const BOTTOM_Y_PT = PAGE_HEIGHT_PT - MARGIN_Y_PT; // 802.20pt

const FONT_REGULAR = "SourceSerif4-Regular";
const FONT_ITALIC = "SourceSerif4-Italic";
const FONT_SEMIBOLD_ITALIC = "SourceSerif4-SemiBoldItalic";
const FONT_BOLD = "SourceSerif4-Bold";

const FONT_FILES = {
  regular: "source-serif-4-latin-400-normal.woff",
  italic: "source-serif-4-latin-400-italic.woff",
  semiBoldItalic: "source-serif-4-latin-600-italic.woff",
  bold: "source-serif-4-latin-700-normal.woff",
} as const;

function getSourceSerifFontPaths(): Record<keyof typeof FONT_FILES, string> {
  const baseDir = path.join(
    process.cwd(),
    "node_modules",
    "@fontsource",
    "source-serif-4",
    "files"
  );
  return {
    regular: path.join(baseDir, FONT_FILES.regular),
    italic: path.join(baseDir, FONT_FILES.italic),
    semiBoldItalic: path.join(baseDir, FONT_FILES.semiBoldItalic),
    bold: path.join(baseDir, FONT_FILES.bold),
  };
}

function normalizeDocumentForPdf(doc: CvDocument): CvDocument {
  const n = normalizePdfText;
  return {
    ...doc,
    fullName: n(doc.fullName),
    headline: n(doc.headline),
    contact: {
      email: n(doc.contact.email),
      phone: n(doc.contact.phone),
      location: n(doc.contact.location),
      linkedin: n(doc.contact.linkedin),
      portfolio: n(doc.contact.portfolio),
    },
    summary: n(doc.summary),
    experiences: doc.experiences.map((exp) => ({
      ...exp,
      company: n(exp.company),
      role: n(exp.role),
      location: n(exp.location ?? ""),
      period: n(exp.period),
      highlights: exp.highlights.map(n),
    })),
    projects: (doc.projects ?? []).map((proj) => ({
      ...proj,
      name: n(proj.name),
      role: n(proj.role),
      context: n(proj.context ?? ""),
      period: n(proj.period),
      highlights: proj.highlights.map(n),
    })),
    educations: doc.educations.map((edu) => ({
      ...edu,
      institution: n(edu.institution),
      degree: n(edu.degree),
      fieldOfStudy: n(edu.fieldOfStudy ?? ""),
      location: n(edu.location ?? ""),
      period: n(edu.period),
      gpa: n(edu.gpa ?? ""),
      highlights: (edu.highlights ?? []).map(n),
    })),
    organizations: doc.organizations.map((org) => ({
      ...org,
      organization: n(org.organization),
      role: n(org.role),
      location: n(org.location ?? ""),
      period: n(org.period),
      highlights: org.highlights.map(n),
    })),
    skills: doc.skills.map(n),
    certifications: doc.certifications.map(n),
  };
}

/**
 * Sanitizes a user's full name into a safe ASCII .pdf download filename.
 */
export function sanitizePdfDownloadFilename(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed || /[/\\]|\.\./.test(trimmed)) {
    return "AksaraCV-Harvard.pdf";
  }

  const ascii = trimmed
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 50);

  return ascii ? `${ascii}-Harvard-CV.pdf` : "AksaraCV-Harvard.pdf";
}

interface ContactPart {
  label: string;
  href?: string;
}

function buildContactParts(doc: CvDocument): ContactPart[] {
  const parts: ContactPart[] = [];
  if (doc.contact.location) {
    parts.push({ label: doc.contact.location });
  }
  if (doc.contact.phone) {
    parts.push({
      label: doc.contact.phone,
      href: `tel:${doc.contact.phone.replace(/[^\d+]/g, "")}`,
    });
  }
  if (doc.contact.email) {
    parts.push({
      label: doc.contact.email,
      href: `mailto:${doc.contact.email}`,
    });
  }
  const linkedinHref = toSafeHref(doc.contact.linkedin);
  if (linkedinHref && doc.contact.linkedin) {
    parts.push({
      label: doc.contact.linkedin.replace(/^https?:\/\/(www\.)?/i, ""),
      href: linkedinHref,
    });
  }
  const portfolioHref = toSafeHref(doc.contact.portfolio);
  if (portfolioHref && doc.contact.portfolio) {
    parts.push({
      label: doc.contact.portfolio.replace(/^https?:\/\/(www\.)?/i, ""),
      href: portfolioHref,
    });
  }
  return parts;
}

/**
 * Computes PDFKit's extra `lineGap` needed to match a CSS line-height multiplier exactly.
 */
function lineGapForMultiplier(
  pdf: PDFKit.PDFDocument,
  fontSizePt: number,
  multiplier: number
): number {
  const naturalLineHeight = pdf.currentLineHeight(false);
  return Math.max(0, fontSizePt * multiplier - naturalLineHeight);
}

/**
 * Builds an ATS-compliant, selectable-text Pure Harvard A4 vector PDF (.pdf) buffer
 * with embedded Source Serif 4 typography, clickable contact links, and 1:1 editor parity.
 */
export async function buildCvPdfBuffer(rawDoc: CvDocument): Promise<Buffer> {
  const doc = normalizeDocumentForPdf(sanitizeCvForExport(rawDoc));
  const labels = getSectionLabels(doc.cvLocale);
  const orderedSections = getOrderedSectionKeys(doc);
  const fontPaths = getSourceSerifFontPaths();

  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    const pdf = new PDFDocument({
      size: [PAGE_WIDTH_PT, PAGE_HEIGHT_PT],
      margins: {
        top: MARGIN_Y_PT,
        bottom: MARGIN_Y_PT,
        left: MARGIN_X_PT,
        right: MARGIN_X_PT,
      },
      autoFirstPage: true,
      compress: true,
      font: fontPaths.regular,
      info: {
        Title: doc.fullName ? `${doc.fullName} - CV` : "AksaraCV - CV",
        Author: doc.fullName || "AksaraCV",
        Creator: "AksaraCV Pure Harvard Editor",
      },
    });

    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);

    pdf.registerFont(FONT_REGULAR, fontPaths.regular);
    pdf.registerFont(FONT_ITALIC, fontPaths.italic);
    pdf.registerFont(FONT_SEMIBOLD_ITALIC, fontPaths.semiBoldItalic);
    pdf.registerFont(FONT_BOLD, fontPaths.bold);

    let cursorY = MARGIN_Y_PT;

    const startNewPage = () => {
      pdf.addPage({
        size: [PAGE_WIDTH_PT, PAGE_HEIGHT_PT],
        margins: {
          top: MARGIN_Y_PT,
          bottom: MARGIN_Y_PT,
          left: MARGIN_X_PT,
          right: MARGIN_X_PT,
        },
      });
      cursorY = MARGIN_Y_PT;
    };

    const ensureSpace = (requiredPt: number) => {
      if (cursorY + requiredPt > BOTTOM_Y_PT && cursorY > MARGIN_Y_PT + 3) {
        startNewPage();
      }
    };

    const BODY_SIZE = 11.5 * PX_TO_PT; // 8.625pt
    const HEADING_SIZE = 12 * PX_TO_PT; // 9pt
    const META_SIZE = 11 * PX_TO_PT; // 8.25pt
    const SECTION_GAP = 14 * PX_TO_PT; // 10.5pt (gap-3.5)
    const BULLET_INDENT = 16 * PX_TO_PT; // 12pt (ml-4)
    const BULLET_GAP = 2 * PX_TO_PT; // 1.5pt (space-y-0.5)
    const BULLET_LIST_MT = 4 * PX_TO_PT; // 3pt (mt-1)

    const measureBodyHeight = (text: string, width: number): number => {
      const safeText = normalizePdfText(text);
      pdf.font(FONT_REGULAR).fontSize(BODY_SIZE);
      const lineGap = lineGapForMultiplier(pdf, BODY_SIZE, 1.45);
      return pdf.heightOfString(safeText, { width, lineGap });
    };

    const measureSectionHeadingHeight = (): number => {
      pdf.font(FONT_BOLD).fontSize(HEADING_SIZE);
      const lineHeight = HEADING_SIZE * 1.35;
      // pb-0.5 (2px) + 1px rule + mb-1.5 (6px)
      return lineHeight + (2 + 1 + 6) * PX_TO_PT;
    };

    const drawSectionHeading = (title: string) => {
      const upper = normalizePdfText(title).toUpperCase();
      pdf.font(FONT_BOLD).fontSize(HEADING_SIZE).fillColor("#000000");
      const lineGap = lineGapForMultiplier(pdf, HEADING_SIZE, 1.35);
      const textH = pdf.heightOfString(upper, {
        width: CONTENT_WIDTH_PT,
        characterSpacing: HEADING_SIZE * 0.09,
        lineGap,
      });

      pdf.text(upper, MARGIN_X_PT, cursorY, {
        width: CONTENT_WIDTH_PT,
        characterSpacing: HEADING_SIZE * 0.09,
        lineGap,
        lineBreak: true,
      });

      const ruleY = cursorY + textH + 2 * PX_TO_PT;
      pdf
        .save()
        .lineWidth(0.75)
        .strokeColor("#000000")
        .moveTo(MARGIN_X_PT, ruleY)
        .lineTo(MARGIN_X_PT + CONTENT_WIDTH_PT, ruleY)
        .stroke()
        .restore();

      cursorY = ruleY + 6 * PX_TO_PT;
    };

    const measureTwoRowEntryHeader = (
      primaryLeft: string,
      primaryRight: string,
      secondaryLeft: string,
      secondaryRight: string
    ): number => {
      let total = 0;

      if (primaryLeft || primaryRight) {
        pdf.font(FONT_REGULAR).fontSize(META_SIZE);
        const rightW = primaryRight ? pdf.widthOfString(primaryRight) : 0;
        const leftAvail = primaryRight
          ? Math.max(80, CONTENT_WIDTH_PT - rightW - 6)
          : CONTENT_WIDTH_PT;

        pdf.font(FONT_BOLD).fontSize(HEADING_SIZE);
        const leftGap = lineGapForMultiplier(pdf, HEADING_SIZE, 1.375);
        const leftH = primaryLeft
          ? pdf.heightOfString(primaryLeft, { width: leftAvail, lineGap: leftGap })
          : 0;

        pdf.font(FONT_REGULAR).fontSize(META_SIZE);
        const rightGap = lineGapForMultiplier(pdf, META_SIZE, 1.375);
        const rightH = primaryRight
          ? pdf.heightOfString(primaryRight, { width: rightW + 2, lineGap: rightGap })
          : 0;

        total += Math.max(leftH, rightH);
      }

      if (secondaryLeft || secondaryRight) {
        pdf.font(FONT_ITALIC).fontSize(META_SIZE);
        const rightW = secondaryRight ? pdf.widthOfString(secondaryRight) : 0;
        const leftAvail = secondaryRight
          ? Math.max(80, CONTENT_WIDTH_PT - rightW - 6)
          : CONTENT_WIDTH_PT;

        pdf.font(FONT_SEMIBOLD_ITALIC).fontSize(BODY_SIZE);
        const leftGap = lineGapForMultiplier(pdf, BODY_SIZE, 1.375);
        const leftH = secondaryLeft
          ? pdf.heightOfString(secondaryLeft, { width: leftAvail, lineGap: leftGap })
          : 0;

        pdf.font(FONT_ITALIC).fontSize(META_SIZE);
        const rightGap = lineGapForMultiplier(pdf, META_SIZE, 1.375);
        const rightH = secondaryRight
          ? pdf.heightOfString(secondaryRight, { width: rightW + 2, lineGap: rightGap })
          : 0;

        total += Math.max(leftH, rightH);
      }

      return total;
    };

    const drawTwoRowEntryHeader = (
      primaryLeft: string,
      primaryRight: string,
      secondaryLeft: string,
      secondaryRight: string
    ) => {
      if (primaryLeft || primaryRight) {
        pdf.font(FONT_REGULAR).fontSize(META_SIZE);
        const rightW = primaryRight ? pdf.widthOfString(primaryRight) : 0;
        const leftAvail = primaryRight
          ? Math.max(80, CONTENT_WIDTH_PT - rightW - 6)
          : CONTENT_WIDTH_PT;

        pdf.font(FONT_BOLD).fontSize(HEADING_SIZE).fillColor("#000000");
        const leftGap = lineGapForMultiplier(pdf, HEADING_SIZE, 1.375);
        const leftH = primaryLeft
          ? pdf.heightOfString(primaryLeft, { width: leftAvail, lineGap: leftGap })
          : 0;
        if (primaryLeft) {
          pdf.text(primaryLeft, MARGIN_X_PT, cursorY, {
            width: leftAvail,
            lineGap: leftGap,
            lineBreak: true,
          });
        }

        pdf.font(FONT_REGULAR).fontSize(META_SIZE).fillColor("#000000");
        const rightGap = lineGapForMultiplier(pdf, META_SIZE, 1.375);
        const rightH = primaryRight
          ? pdf.heightOfString(primaryRight, { width: rightW + 2, lineGap: rightGap })
          : 0;
        if (primaryRight) {
          pdf.text(primaryRight, MARGIN_X_PT, cursorY + 0.5, {
            width: CONTENT_WIDTH_PT,
            align: "right",
            lineGap: rightGap,
            lineBreak: false,
          });
        }

        cursorY += Math.max(leftH, rightH);
      }

      if (secondaryLeft || secondaryRight) {
        pdf.font(FONT_ITALIC).fontSize(META_SIZE);
        const rightW = secondaryRight ? pdf.widthOfString(secondaryRight) : 0;
        const leftAvail = secondaryRight
          ? Math.max(80, CONTENT_WIDTH_PT - rightW - 6)
          : CONTENT_WIDTH_PT;

        pdf.font(FONT_SEMIBOLD_ITALIC).fontSize(BODY_SIZE).fillColor("#000000");
        const leftGap = lineGapForMultiplier(pdf, BODY_SIZE, 1.375);
        const leftH = secondaryLeft
          ? pdf.heightOfString(secondaryLeft, { width: leftAvail, lineGap: leftGap })
          : 0;
        if (secondaryLeft) {
          pdf.text(secondaryLeft, MARGIN_X_PT, cursorY, {
            width: leftAvail,
            lineGap: leftGap,
            lineBreak: true,
          });
        }

        pdf.font(FONT_ITALIC).fontSize(META_SIZE).fillColor("#000000");
        const rightGap = lineGapForMultiplier(pdf, META_SIZE, 1.375);
        const rightH = secondaryRight
          ? pdf.heightOfString(secondaryRight, { width: rightW + 2, lineGap: rightGap })
          : 0;
        if (secondaryRight) {
          pdf.text(secondaryRight, MARGIN_X_PT, cursorY + 0.3, {
            width: CONTENT_WIDTH_PT,
            align: "right",
            lineGap: rightGap,
            lineBreak: false,
          });
        }

        cursorY += Math.max(leftH, rightH);
      }
    };

    const drawBullet = (text: string) => {
      const bulletWidth = CONTENT_WIDTH_PT - BULLET_INDENT;
      const height = measureBodyHeight(text, bulletWidth);
      ensureSpace(height);

      pdf.font(FONT_REGULAR).fontSize(BODY_SIZE).fillColor("#000000");
      const lineGap = lineGapForMultiplier(pdf, BODY_SIZE, 1.45);
      const singleLineH = pdf.currentLineHeight(false);

      // Draw crisp circular vector disc aligned with the first line cap-height midpoint
      pdf
        .save()
        .circle(MARGIN_X_PT + 4.5, cursorY + singleLineH * 0.48, 1.35)
        .fill("#000000")
        .restore();

      pdf.text(text, MARGIN_X_PT + BULLET_INDENT, cursorY, {
        width: bulletWidth,
        lineGap,
        lineBreak: true,
      });

      cursorY += height;
    };

    // === 1. Classic Centered Pure Harvard Header ===
    const nameText = (doc.fullName || "NAMA LENGKAP").toUpperCase();
    const nameSize = 25 * PX_TO_PT; // 18.75pt
    pdf.font(FONT_BOLD).fontSize(nameSize).fillColor("#000000");
    const nameGap = lineGapForMultiplier(pdf, nameSize, 1.2);
    const nameH = pdf.heightOfString(nameText, {
      width: CONTENT_WIDTH_PT,
      characterSpacing: nameSize * 0.06,
      lineGap: nameGap,
    });
    pdf.text(nameText, MARGIN_X_PT, cursorY, {
      width: CONTENT_WIDTH_PT,
      align: "center",
      characterSpacing: nameSize * 0.06,
      lineGap: nameGap,
    });
    cursorY += nameH;

    if (doc.headline) {
      cursorY += 2 * PX_TO_PT;
      const headlineSize = 12.5 * PX_TO_PT; // 9.375pt
      pdf.font(FONT_ITALIC).fontSize(headlineSize).fillColor("#000000");
      const hlGap = lineGapForMultiplier(pdf, headlineSize, 1.375);
      const hlH = pdf.heightOfString(doc.headline, { width: CONTENT_WIDTH_PT, lineGap: hlGap });
      pdf.text(doc.headline, MARGIN_X_PT, cursorY, {
        width: CONTENT_WIDTH_PT,
        align: "center",
        lineGap: hlGap,
      });
      cursorY += hlH;
    }

    const contactParts = buildContactParts(doc);
    if (contactParts.length > 0) {
      cursorY += 4 * PX_TO_PT;
      pdf.font(FONT_REGULAR).fontSize(META_SIZE).fillColor("#000000");
      const sepText = "  ·  ";
      const sepWidth = pdf.widthOfString(sepText);
      const lineHeight = META_SIZE * 1.375;

      // Pack contact parts onto balanced lines with zero leading or trailing '·'
      const contactLines: ContactPart[][] = [];
      let currentLine: ContactPart[] = [];
      let currentWidth = 0;

      for (const part of contactParts) {
        const partWidth = pdf.widthOfString(part.label);
        const projected =
          currentLine.length === 0 ? partWidth : currentWidth + sepWidth + partWidth;
        if (currentLine.length > 0 && projected > CONTENT_WIDTH_PT) {
          contactLines.push(currentLine);
          currentLine = [part];
          currentWidth = partWidth;
        } else {
          currentLine.push(part);
          currentWidth = projected;
        }
      }
      if (currentLine.length > 0) {
        contactLines.push(currentLine);
      }

      for (let lineIdx = 0; lineIdx < contactLines.length; lineIdx += 1) {
        const line = contactLines[lineIdx]!;
        const totalLineWidth =
          line.reduce((sum, item) => sum + pdf.widthOfString(item.label), 0) +
          Math.max(0, line.length - 1) * sepWidth;
        let x = MARGIN_X_PT + Math.max(0, (CONTENT_WIDTH_PT - totalLineWidth) / 2);

        for (let i = 0; i < line.length; i += 1) {
          const item = line[i]!;
          const itemW = pdf.widthOfString(item.label);
          pdf.text(item.label, x, cursorY, {
            lineBreak: false,
            link: item.href,
            underline: false,
          });
          x += itemW;
          if (i < line.length - 1) {
            pdf.text(sepText, x, cursorY, { lineBreak: false });
            x += sepWidth;
          }
        }
        cursorY += lineHeight + (lineIdx < contactLines.length - 1 ? 2 * PX_TO_PT : 0);
      }
    }

    // Header bottom rule: pb-2.5 (10px) + border-b (1px) + mb-4 (16px)
    const headerRuleY = cursorY + 10 * PX_TO_PT;
    pdf
      .save()
      .lineWidth(0.75)
      .strokeColor("#000000")
      .moveTo(MARGIN_X_PT, headerRuleY)
      .lineTo(MARGIN_X_PT + CONTENT_WIDTH_PT, headerRuleY)
      .stroke()
      .restore();
    cursorY = headerRuleY + 16 * PX_TO_PT;

    // === 2. Ordered Pure Harvard CV Sections ===
    let renderedSections = 0;
    const beginSectionGap = () => {
      if (renderedSections > 0 && cursorY > MARGIN_Y_PT + 1) {
        cursorY += SECTION_GAP;
      }
    };

    const headingH = measureSectionHeadingHeight();

    const drawEntryListSection = (
      title: string,
      entries: Array<{
        primaryLeft: string;
        primaryRight: string;
        secondaryLeft: string;
        secondaryRight: string;
        bullets: string[];
      }>,
      entryGapPx: number
    ) => {
      if (entries.length === 0) return;

      beginSectionGap();
      const firstEntry = entries[0]!;
      const firstHeaderH = measureTwoRowEntryHeader(
        firstEntry.primaryLeft,
        firstEntry.primaryRight,
        firstEntry.secondaryLeft,
        firstEntry.secondaryRight
      );
      const firstBulletH =
        firstEntry.bullets.length > 0
          ? BULLET_LIST_MT +
            measureBodyHeight(firstEntry.bullets[0]!, CONTENT_WIDTH_PT - BULLET_INDENT)
          : 0;
      ensureSpace(headingH + firstHeaderH + firstBulletH);
      drawSectionHeading(title);

      const entryGapPt = entryGapPx * PX_TO_PT;

      for (let i = 0; i < entries.length; i += 1) {
        const entry = entries[i]!;
        if (i > 0 && cursorY > MARGIN_Y_PT + 1) {
          cursorY += entryGapPt;
        }

        const headerH = measureTwoRowEntryHeader(
          entry.primaryLeft,
          entry.primaryRight,
          entry.secondaryLeft,
          entry.secondaryRight
        );
        const bullet1H =
          entry.bullets.length > 0
            ? BULLET_LIST_MT +
              measureBodyHeight(entry.bullets[0]!, CONTENT_WIDTH_PT - BULLET_INDENT)
            : 0;
        ensureSpace(headerH + bullet1H);
        drawTwoRowEntryHeader(
          entry.primaryLeft,
          entry.primaryRight,
          entry.secondaryLeft,
          entry.secondaryRight
        );

        if (entry.bullets.length > 0) {
          cursorY += BULLET_LIST_MT;
          for (let bIdx = 0; bIdx < entry.bullets.length; bIdx += 1) {
            if (bIdx > 0 && cursorY > MARGIN_Y_PT + 1) {
              cursorY += BULLET_GAP;
            }
            drawBullet(entry.bullets[bIdx]!);
          }
        }
      }

      renderedSections += 1;
    };

    for (const sectionKey of orderedSections) {
      switch (sectionKey) {
        case "summary":
          if (doc.summary) {
            beginSectionGap();
            const paragraphs = doc.summary.split(/\r?\n/);
            const firstParaH = measureBodyHeight(paragraphs[0] || " ", CONTENT_WIDTH_PT);
            ensureSpace(headingH + firstParaH);
            drawSectionHeading(labels.summary);

            for (let pIdx = 0; pIdx < paragraphs.length; pIdx += 1) {
              const line = paragraphs[pIdx] ?? "";
              if (!line.trim()) {
                cursorY += BODY_SIZE * 1.45;
                continue;
              }
              const paraH = measureBodyHeight(line, CONTENT_WIDTH_PT);
              ensureSpace(paraH);
              pdf.font(FONT_REGULAR).fontSize(BODY_SIZE).fillColor("#000000");
              const lineGap = lineGapForMultiplier(pdf, BODY_SIZE, 1.45);
              pdf.text(line, MARGIN_X_PT, cursorY, {
                width: CONTENT_WIDTH_PT,
                lineGap,
                lineBreak: true,
              });
              cursorY += paraH;
            }
            renderedSections += 1;
          }
          break;

        case "experiences":
          drawEntryListSection(
            labels.experiences,
            doc.experiences.map((exp) => ({
              primaryLeft: exp.company,
              primaryRight: exp.location ?? "",
              secondaryLeft: exp.role,
              secondaryRight: exp.period,
              bullets: exp.highlights,
            })),
            12
          );
          break;

        case "projects":
          drawEntryListSection(
            labels.projects,
            doc.projects.map((proj) => ({
              primaryLeft: proj.name,
              primaryRight: proj.context ?? "",
              secondaryLeft: proj.role,
              secondaryRight: proj.period,
              bullets: proj.highlights,
            })),
            12
          );
          break;

        case "educations":
          drawEntryListSection(
            labels.educations,
            doc.educations.map((edu) => {
              const degreeLine = [edu.degree, edu.fieldOfStudy].filter(Boolean).join(" ");
              const cleanedGpa = edu.gpa ? edu.gpa.replace(/^(IPK|GPA)[:\s]*/i, "").trim() : "";
              const rightMeta = [cleanedGpa ? `${labels.gpaLabel}: ${cleanedGpa}` : "", edu.period]
                .filter(Boolean)
                .join(" · ");
              return {
                primaryLeft: edu.institution,
                primaryRight: edu.location ?? "",
                secondaryLeft: degreeLine,
                secondaryRight: rightMeta,
                bullets: edu.highlights ?? [],
              };
            }),
            10
          );
          break;

        case "organizations":
          drawEntryListSection(
            labels.organizations,
            doc.organizations.map((org) => ({
              primaryLeft: org.organization,
              primaryRight: org.location ?? "",
              secondaryLeft: org.role,
              secondaryRight: org.period,
              bullets: org.highlights,
            })),
            10
          );
          break;

        case "skills":
          if (doc.skills.length > 0) {
            beginSectionGap();
            const skillsText = doc.skills.join(", ");
            const skillsH = measureBodyHeight(skillsText, CONTENT_WIDTH_PT);
            ensureSpace(headingH + skillsH);
            drawSectionHeading(labels.skills);

            pdf.font(FONT_REGULAR).fontSize(BODY_SIZE).fillColor("#000000");
            const lineGap = lineGapForMultiplier(pdf, BODY_SIZE, 1.45);
            pdf.text(skillsText, MARGIN_X_PT, cursorY, {
              width: CONTENT_WIDTH_PT,
              lineGap,
              lineBreak: true,
            });
            cursorY += skillsH;
            renderedSections += 1;
          }
          break;

        case "certifications":
          if (doc.certifications.length > 0) {
            beginSectionGap();
            const firstCertH = measureBodyHeight(
              doc.certifications[0]!,
              CONTENT_WIDTH_PT - BULLET_INDENT
            );
            ensureSpace(headingH + firstCertH);
            drawSectionHeading(labels.certifications);

            for (let cIdx = 0; cIdx < doc.certifications.length; cIdx += 1) {
              if (cIdx > 0 && cursorY > MARGIN_Y_PT + 1) {
                cursorY += BULLET_GAP;
              }
              drawBullet(doc.certifications[cIdx]!);
            }
            renderedSections += 1;
          }
          break;
      }
    }

    pdf.end();
  });
}
