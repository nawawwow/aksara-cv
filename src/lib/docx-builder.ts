import { AlignmentType, BorderStyle, Document, Packer, Paragraph, TextRun } from "docx";
import {
  getOrderedSectionKeys,
  getSectionLabels,
  sanitizeCvForExport,
  type CvDocument,
} from "./cv-schema";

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

function createSectionHeading(title: string): Paragraph {
  return new Paragraph({
    spacing: { before: 200, after: 80 },
    border: {
      bottom: {
        style: BorderStyle.SINGLE,
        size: 6,
        color: "000000",
      },
    },
    children: [
      new TextRun({
        text: title.toUpperCase(),
        bold: true,
        size: 21,
        color: "000000",
      }),
    ],
  });
}

function createBulletParagraph(text: string): Paragraph {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 40 },
    children: [
      new TextRun({
        text,
        size: 20,
        color: "000000",
      }),
    ],
  });
}

function createTwoRowHarvardEntry(
  primaryLeft: string,
  primaryRight: string,
  secondaryLeft: string,
  secondaryRight: string
): Paragraph[] {
  const rows: Paragraph[] = [];

  if (primaryLeft || primaryRight) {
    const runs: TextRun[] = [];
    if (primaryLeft) {
      runs.push(new TextRun({ text: primaryLeft, bold: true, size: 21, color: "000000" }));
    }
    if (primaryRight) {
      runs.push(
        new TextRun({
          text: primaryLeft ? `  ·  ${primaryRight}` : primaryRight,
          size: 19,
          color: "374151",
        })
      );
    }
    rows.push(new Paragraph({ spacing: { before: 90, after: 20 }, children: runs }));
  }

  if (secondaryLeft || secondaryRight) {
    const runs: TextRun[] = [];
    if (secondaryLeft) {
      runs.push(
        new TextRun({ text: secondaryLeft, italics: true, bold: true, size: 20, color: "000000" })
      );
    }
    if (secondaryRight) {
      runs.push(
        new TextRun({
          text: secondaryLeft ? `  (${secondaryRight})` : secondaryRight,
          italics: true,
          size: 19,
          color: "374151",
        })
      );
    }
    rows.push(new Paragraph({ spacing: { after: 35 }, children: runs }));
  }

  return rows;
}

/**
 * Builds an ATS-compliant single-column Pure Harvard OOXML (.docx) buffer
 * without layout tables, photos, or floating text boxes.
 */
export async function buildCvDocxBuffer(rawDoc: CvDocument): Promise<Buffer> {
  const doc = sanitizeCvForExport(rawDoc);
  const labels = getSectionLabels(doc.cvLocale);
  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: doc.fullName || "Nama Lengkap",
          allCaps: true,
          bold: true,
          size: 32,
          color: "000000",
        }),
      ],
    })
  );

  if (doc.headline) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 50 },
        children: [
          new TextRun({
            text: doc.headline,
            italics: true,
            size: 21,
            color: "111827",
          }),
        ],
      })
    );
  }

  const contactItems = [
    doc.contact.location,
    doc.contact.phone,
    doc.contact.email,
    doc.contact.linkedin ?? "",
    doc.contact.portfolio ?? "",
  ]
    .map((item) => item.trim().replace(/^https?:\/\/(www\.)?/i, ""))
    .filter(Boolean);

  if (contactItems.length > 0) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 140 },
        border: {
          bottom: {
            style: BorderStyle.SINGLE,
            size: 6,
            color: "000000",
          },
        },
        children: [
          new TextRun({
            text: contactItems.join("  ·  "),
            size: 19,
            color: "111827",
          }),
        ],
      })
    );
  }

  const orderedSections = getOrderedSectionKeys(doc);

  for (const sectionKey of orderedSections) {
    switch (sectionKey) {
      case "summary":
        if (doc.summary) {
          children.push(createSectionHeading(labels.summary));
          children.push(
            new Paragraph({
              spacing: { after: 100 },
              children: [
                new TextRun({
                  text: doc.summary,
                  size: 20,
                  color: "000000",
                }),
              ],
            })
          );
        }
        break;

      case "experiences":
        if (doc.experiences.length > 0) {
          children.push(createSectionHeading(labels.experiences));
          for (const exp of doc.experiences) {
            children.push(
              ...createTwoRowHarvardEntry(exp.company, exp.location ?? "", exp.role, exp.period)
            );
            for (const bullet of exp.highlights) {
              children.push(createBulletParagraph(bullet));
            }
          }
        }
        break;

      case "projects":
        if (doc.projects.length > 0) {
          children.push(createSectionHeading(labels.projects));
          for (const proj of doc.projects) {
            children.push(
              ...createTwoRowHarvardEntry(proj.name, proj.context ?? "", proj.role, proj.period)
            );
            for (const bullet of proj.highlights) {
              children.push(createBulletParagraph(bullet));
            }
          }
        }
        break;

      case "educations":
        if (doc.educations.length > 0) {
          children.push(createSectionHeading(labels.educations));
          for (const edu of doc.educations) {
            const degreeLabel = [edu.degree, edu.fieldOfStudy].filter(Boolean).join(" ");
            const cleanedGpa = edu.gpa ? edu.gpa.replace(/^(IPK|GPA)[:\s]*/i, "").trim() : "";
            const periodWithGpa = [
              edu.period,
              cleanedGpa ? `${labels.gpaLabel}: ${cleanedGpa}` : "",
            ]
              .filter(Boolean)
              .join(" · ");
            children.push(
              ...createTwoRowHarvardEntry(
                edu.institution,
                edu.location ?? "",
                degreeLabel,
                periodWithGpa
              )
            );
            for (const bullet of edu.highlights ?? []) {
              children.push(createBulletParagraph(bullet));
            }
          }
        }
        break;

      case "organizations":
        if (doc.organizations.length > 0) {
          children.push(createSectionHeading(labels.organizations));
          for (const org of doc.organizations) {
            children.push(
              ...createTwoRowHarvardEntry(
                org.organization,
                org.location ?? "",
                org.role,
                org.period
              )
            );
            for (const bullet of org.highlights) {
              children.push(createBulletParagraph(bullet));
            }
          }
        }
        break;

      case "skills":
        if (doc.skills.length > 0) {
          children.push(createSectionHeading(labels.skills));
          children.push(
            new Paragraph({
              spacing: { after: 80 },
              children: [
                new TextRun({
                  text: `${doc.skills.join(", ")}.`,
                  size: 20,
                  color: "000000",
                }),
              ],
            })
          );
        }
        break;

      case "certifications":
        if (doc.certifications.length > 0) {
          children.push(createSectionHeading(labels.certifications));
          for (const cert of doc.certifications) {
            children.push(createBulletParagraph(cert));
          }
        }
        break;
    }
  }

  const document = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Georgia",
            size: 20,
            color: "000000",
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906,
              height: 16838,
            },
            margin: {
              top: 850,
              right: 900,
              bottom: 850,
              left: 900,
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(document);
}
