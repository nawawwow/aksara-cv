import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  LevelFormat,
  LineRuleType,
  Packer,
  Paragraph,
  Tab,
  TabStopType,
  TextRun,
  type ParagraphChild,
} from "docx";
import {
  getOrderedSectionKeys,
  getSectionLabels,
  sanitizeCvForExport,
  toSafeHref,
  type CvDocument,
} from "./cv-schema";

/** Exact A4 dimensions and 14mm x 15mm margins in OOXML twips (1 mm = 56.6929 twips). */
const PAGE_WIDTH_TWIPS = 11906; // 210mm
const PAGE_HEIGHT_TWIPS = 16838; // 297mm
const MARGIN_Y_TWIPS = 794; // 14mm
const MARGIN_X_TWIPS = 850; // 15mm
const CONTENT_WIDTH_TWIPS = PAGE_WIDTH_TWIPS - MARGIN_X_TWIPS * 2; // 10206 twips (180mm)

const HARVARD_FONT = "Georgia";
const HARVARD_BLACK = "000000";
const BULLET_REF = "aksara-harvard-bullets";

/** Typography scale in OOXML half-points (2 = 1pt), calibrated 1:1 against Editor & PDF. */
const SIZE_NAME = 36; // 18pt (matches 25px / 18.75pt Source Serif 4 optical width)
const SIZE_HEADLINE = 19; // 9.5pt (matches 12.5px / 9.375pt)
const SIZE_HEADING = 18; // 9pt (matches 12px / 9pt)
const SIZE_BODY = 17; // 8.5pt (matches 11.5px / 8.625pt)
const SIZE_META = 16; // 8pt (matches 11px / 8.25pt so 5-item contact bar fits on 1 line)

/**
 * Minimum line heights in OOXML twips (1pt = 20 twips), matching Editor CSS line-heights 1:1
 * without Word's inflated AUTO multiplier on Georgia's tall native line metrics.
 */
const LINE_NAME = 450; // 22.5pt (25px * 1.2)
const LINE_HEADING = 244; // 12.2pt (12px * 1.35)
const LINE_SNUG = 238; // 11.9pt (11.5px * 1.375)
const LINE_BODY = 250; // 12.5pt (11.5px * 1.45)

/**
 * Distinct border spaces prevent Microsoft Word from collapsing consecutive paragraphs
 * with identical bottom borders (ECMA-376 pBdr adjacent-border merging rule).
 */
const HEADER_BOTTOM_BORDER = {
  bottom: {
    style: BorderStyle.SINGLE,
    size: 6,
    space: 8,
    color: HARVARD_BLACK,
  },
} as const;

const SECTION_BOTTOM_BORDER = {
  bottom: {
    style: BorderStyle.SINGLE,
    size: 6,
    space: 2,
    color: HARVARD_BLACK,
  },
} as const;

interface ContactPart {
  label: string;
  href?: string;
}

/**
 * Sanitizes a user's full name into a safe ASCII .docx download filename.
 */
export function sanitizeDownloadFilename(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed || /[/\\]|\.\./.test(trimmed)) {
    return "AksaraCV-Harvard.docx";
  }

  const ascii = trimmed
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 50);

  return ascii ? `${ascii}-Harvard-CV.docx` : "AksaraCV-Harvard.docx";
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

function createSectionHeading(title: string, isFirstSection: boolean): Paragraph {
  return new Paragraph({
    keepNext: true,
    keepLines: true,
    spacing: {
      before: isFirstSection ? 0 : 210, // gap-3.5 (14px = 210 twips)
      after: 90, // mb-1.5 (6px = 90 twips)
      line: LINE_HEADING,
      lineRule: LineRuleType.AT_LEAST,
    },
    border: SECTION_BOTTOM_BORDER,
    children: [
      new TextRun({
        text: title.toUpperCase(),
        bold: true,
        size: SIZE_HEADING,
        characterSpacing: 16, // tracking-[0.09em]
        color: HARVARD_BLACK,
      }),
    ],
  });
}

function createBulletParagraph(text: string, isLastBullet: boolean): Paragraph {
  return new Paragraph({
    numbering: {
      reference: BULLET_REF,
      level: 0,
    },
    keepLines: true,
    spacing: {
      before: 0,
      after: isLastBullet ? 0 : 30, // space-y-0.5 (2px = 30 twips)
      line: LINE_BODY,
      lineRule: LineRuleType.AT_LEAST,
    },
    children: [
      new TextRun({
        text,
        size: SIZE_BODY,
        color: HARVARD_BLACK,
      }),
    ],
  });
}

function createTwoRowHarvardEntry(
  primaryLeft: string,
  primaryRight: string,
  secondaryLeft: string,
  secondaryRight: string,
  options: {
    beforeTwips: number;
    hasBullets: boolean;
  }
): Paragraph[] {
  const rows: Paragraph[] = [];
  const hasPrimary = Boolean(primaryLeft || primaryRight);
  const hasSecondary = Boolean(secondaryLeft || secondaryRight);

  if (hasPrimary) {
    const runs: TextRun[] = [];
    if (primaryLeft) {
      runs.push(
        new TextRun({
          text: primaryLeft,
          bold: true,
          size: SIZE_HEADING,
          color: HARVARD_BLACK,
        })
      );
    }
    if (primaryRight) {
      runs.push(
        new TextRun({
          children: [new Tab(), primaryRight],
          size: SIZE_META,
          color: HARVARD_BLACK,
        })
      );
    }

    rows.push(
      new Paragraph({
        keepNext: hasSecondary || options.hasBullets,
        keepLines: true,
        tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_WIDTH_TWIPS }],
        spacing: {
          before: options.beforeTwips,
          after: !hasSecondary && options.hasBullets ? 60 : 0,
          line: LINE_SNUG,
          lineRule: LineRuleType.AT_LEAST,
        },
        children: runs,
      })
    );
  }

  if (hasSecondary) {
    const runs: TextRun[] = [];
    if (secondaryLeft) {
      runs.push(
        new TextRun({
          text: secondaryLeft,
          bold: true,
          italics: true,
          size: SIZE_BODY,
          color: HARVARD_BLACK,
        })
      );
    }
    if (secondaryRight) {
      runs.push(
        new TextRun({
          children: [new Tab(), secondaryRight],
          italics: true,
          size: SIZE_META,
          color: HARVARD_BLACK,
        })
      );
    }

    rows.push(
      new Paragraph({
        keepNext: options.hasBullets,
        keepLines: true,
        tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_WIDTH_TWIPS }],
        spacing: {
          before: hasPrimary ? 0 : options.beforeTwips,
          after: options.hasBullets ? 60 : 0, // mt-1 (4px = 60 twips) before bullets
          line: LINE_SNUG,
          lineRule: LineRuleType.AT_LEAST,
        },
        children: runs,
      })
    );
  }

  return rows;
}

/**
 * Builds an ATS-compliant single-column Pure Harvard OOXML (.docx) buffer
 * without layout tables, photos, or floating text boxes, aligned 1:1 with the A4 editor & PDF.
 */
export async function buildCvDocxBuffer(rawDoc: CvDocument): Promise<Buffer> {
  const doc = sanitizeCvForExport(rawDoc);
  const labels = getSectionLabels(doc.cvLocale);
  const children: Paragraph[] = [];

  const contactParts = buildContactParts(doc);
  const hasHeadline = Boolean(doc.headline);
  const hasContacts = contactParts.length > 0;

  // === 1. Classic Centered Pure Harvard Header ===
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      keepNext: hasHeadline || hasContacts,
      keepLines: true,
      border: !hasHeadline && !hasContacts ? HEADER_BOTTOM_BORDER : undefined,
      spacing: {
        before: 0,
        after: hasHeadline || hasContacts ? 30 : 240,
        line: LINE_NAME,
        lineRule: LineRuleType.AT_LEAST,
      },
      children: [
        new TextRun({
          text: doc.fullName || "NAMA LENGKAP",
          allCaps: true,
          bold: true,
          size: SIZE_NAME,
          characterSpacing: 20, // tracking-[0.06em]
          color: HARVARD_BLACK,
        }),
      ],
    })
  );

  if (hasHeadline) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        keepNext: hasContacts,
        keepLines: true,
        border: !hasContacts ? HEADER_BOTTOM_BORDER : undefined,
        spacing: {
          before: 0,
          after: hasContacts ? 60 : 240,
          line: LINE_SNUG,
          lineRule: LineRuleType.AT_LEAST,
        },
        children: [
          new TextRun({
            text: doc.headline,
            italics: true,
            size: SIZE_HEADLINE,
            color: HARVARD_BLACK,
          }),
        ],
      })
    );
  }

  if (hasContacts) {
    const contactChildren: ParagraphChild[] = [];
    for (let i = 0; i < contactParts.length; i += 1) {
      const part = contactParts[i]!;
      if (part.href) {
        contactChildren.push(
          new ExternalHyperlink({
            link: part.href,
            children: [
              new TextRun({
                text: part.label,
                size: SIZE_META,
                color: HARVARD_BLACK,
              }),
            ],
          })
        );
      } else {
        contactChildren.push(
          new TextRun({
            text: part.label,
            size: SIZE_META,
            color: HARVARD_BLACK,
          })
        );
      }

      if (i < contactParts.length - 1) {
        contactChildren.push(
          new TextRun({
            text: "  ·  ",
            size: SIZE_META,
            color: HARVARD_BLACK,
          })
        );
      }
    }

    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        keepLines: true,
        border: HEADER_BOTTOM_BORDER,
        spacing: {
          before: 0,
          after: 240, // mb-4 (16px = 240 twips) below header bottom rule
          line: LINE_SNUG,
          lineRule: LineRuleType.AT_LEAST,
        },
        children: contactChildren,
      })
    );
  }

  // === 2. Ordered Pure Harvard CV Sections ===
  const orderedSections = getOrderedSectionKeys(doc);
  let renderedSections = 0;

  const pushEntrySection = (
    title: string,
    entries: Array<{
      primaryLeft: string;
      primaryRight: string;
      secondaryLeft: string;
      secondaryRight: string;
      bullets: string[];
    }>,
    entryGapTwips: number
  ) => {
    if (entries.length === 0) return;
    children.push(createSectionHeading(title, renderedSections === 0));

    for (let idx = 0; idx < entries.length; idx += 1) {
      const entry = entries[idx]!;
      children.push(
        ...createTwoRowHarvardEntry(
          entry.primaryLeft,
          entry.primaryRight,
          entry.secondaryLeft,
          entry.secondaryRight,
          {
            beforeTwips: idx === 0 ? 0 : entryGapTwips,
            hasBullets: entry.bullets.length > 0,
          }
        )
      );
      for (let bIdx = 0; bIdx < entry.bullets.length; bIdx += 1) {
        children.push(
          createBulletParagraph(entry.bullets[bIdx]!, bIdx === entry.bullets.length - 1)
        );
      }
    }

    renderedSections += 1;
  };

  for (const sectionKey of orderedSections) {
    switch (sectionKey) {
      case "summary":
        if (doc.summary) {
          children.push(createSectionHeading(labels.summary, renderedSections === 0));
          const summaryLines = doc.summary.split(/\r?\n/);
          for (let i = 0; i < summaryLines.length; i += 1) {
            const line = summaryLines[i] ?? "";
            children.push(
              new Paragraph({
                keepLines: true,
                spacing: {
                  before: 0,
                  after: 0,
                  line: LINE_BODY,
                  lineRule: LineRuleType.AT_LEAST,
                },
                children: line
                  ? [
                      new TextRun({
                        text: line,
                        size: SIZE_BODY,
                        color: HARVARD_BLACK,
                      }),
                    ]
                  : [],
              })
            );
          }
          renderedSections += 1;
        }
        break;

      case "experiences":
        pushEntrySection(
          labels.experiences,
          doc.experiences.map((exp) => ({
            primaryLeft: exp.company,
            primaryRight: exp.location ?? "",
            secondaryLeft: exp.role,
            secondaryRight: exp.period,
            bullets: exp.highlights,
          })),
          180 // space-y-3 (12px = 180 twips)
        );
        break;

      case "projects":
        pushEntrySection(
          labels.projects,
          doc.projects.map((proj) => ({
            primaryLeft: proj.name,
            primaryRight: proj.context ?? "",
            secondaryLeft: proj.role,
            secondaryRight: proj.period,
            bullets: proj.highlights,
          })),
          180 // space-y-3 (12px = 180 twips)
        );
        break;

      case "educations":
        pushEntrySection(
          labels.educations,
          doc.educations.map((edu) => {
            const degreeLabel = [edu.degree, edu.fieldOfStudy].filter(Boolean).join(" ");
            const cleanedGpa = edu.gpa ? edu.gpa.replace(/^(IPK|GPA)[:\s]*/i, "").trim() : "";
            const rightMeta = [cleanedGpa ? `${labels.gpaLabel}: ${cleanedGpa}` : "", edu.period]
              .filter(Boolean)
              .join(" · ");
            return {
              primaryLeft: edu.institution,
              primaryRight: edu.location ?? "",
              secondaryLeft: degreeLabel,
              secondaryRight: rightMeta,
              bullets: edu.highlights ?? [],
            };
          }),
          150 // space-y-2.5 (10px = 150 twips)
        );
        break;

      case "organizations":
        pushEntrySection(
          labels.organizations,
          doc.organizations.map((org) => ({
            primaryLeft: org.organization,
            primaryRight: org.location ?? "",
            secondaryLeft: org.role,
            secondaryRight: org.period,
            bullets: org.highlights,
          })),
          150 // space-y-2.5 (10px = 150 twips)
        );
        break;

      case "skills":
        if (doc.skills.length > 0) {
          children.push(createSectionHeading(labels.skills, renderedSections === 0));
          children.push(
            new Paragraph({
              keepLines: true,
              spacing: {
                before: 0,
                after: 0,
                line: LINE_BODY,
                lineRule: LineRuleType.AT_LEAST,
              },
              children: [
                new TextRun({
                  text: doc.skills.join(", "),
                  size: SIZE_BODY,
                  color: HARVARD_BLACK,
                }),
              ],
            })
          );
          renderedSections += 1;
        }
        break;

      case "certifications":
        if (doc.certifications.length > 0) {
          children.push(createSectionHeading(labels.certifications, renderedSections === 0));
          for (let cIdx = 0; cIdx < doc.certifications.length; cIdx += 1) {
            children.push(
              createBulletParagraph(
                doc.certifications[cIdx]!,
                cIdx === doc.certifications.length - 1
              )
            );
          }
          renderedSections += 1;
        }
        break;
    }
  }

  const document = new Document({
    title: doc.fullName ? `${doc.fullName} - CV` : "AksaraCV - CV",
    creator: doc.fullName || "AksaraCV",
    description: "Pure Harvard ATS CV generated by AksaraCV",
    numbering: {
      config: [
        {
          reference: BULLET_REF,
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "•",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: {
                    left: 240, // ml-4 (16px = 240 twips)
                    hanging: 150,
                  },
                },
                run: {
                  font: HARVARD_FONT,
                  size: SIZE_BODY,
                  color: HARVARD_BLACK,
                },
              },
            },
          ],
        },
      ],
    },
    styles: {
      default: {
        document: {
          run: {
            font: HARVARD_FONT,
            size: SIZE_BODY,
            color: HARVARD_BLACK,
          },
          paragraph: {
            spacing: {
              before: 0,
              after: 0,
              line: LINE_BODY,
              lineRule: LineRuleType.AT_LEAST,
            },
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: PAGE_WIDTH_TWIPS,
              height: PAGE_HEIGHT_TWIPS,
            },
            margin: {
              top: MARGIN_Y_TWIPS,
              right: MARGIN_X_TWIPS,
              bottom: MARGIN_Y_TWIPS,
              left: MARGIN_X_TWIPS,
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(document);
}
