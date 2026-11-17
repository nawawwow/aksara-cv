import { AlignmentType, BorderStyle, Document, ImageRun, Packer, Paragraph, TextRun } from "docx";
import { getSectionLabels, shouldRenderPhoto, type CvDocument } from "./cv-schema";

export interface ValidatedPhoto {
  type: "png" | "jpg";
  data: Buffer;
}

const DATA_URL_CAPTURE = /^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/;

/**
 * Sanitizes a user's full name into a safe ASCII .docx download filename.
 */
export function sanitizeDownloadFilename(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed || /[/\\]|\.\./.test(trimmed)) {
    return "AksaraCV-CV.docx";
  }

  const ascii = trimmed
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 50);

  return ascii ? `${ascii}-CV.docx` : "AksaraCV-CV.docx";
}

/**
 * Decodes a base64 PNG/JPEG data URL and verifies its binary magic bytes.
 */
export function decodeValidatedPhoto(dataUrl?: string): ValidatedPhoto | null {
  if (!dataUrl) return null;
  const match = DATA_URL_CAPTURE.exec(dataUrl);
  if (!match) return null;

  const declaredExt = match[1];
  const base64Payload = match[2];
  if (!declaredExt || !base64Payload) return null;

  const buffer = Buffer.from(base64Payload, "base64");
  if (buffer.byteLength < 8) return null;

  const isPng =
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  if (declaredExt === "png" && isPng) {
    return { type: "png", data: buffer };
  }
  if ((declaredExt === "jpeg" || declaredExt === "jpg") && isJpeg) {
    return { type: "jpg", data: buffer };
  }

  return null;
}

function createSectionHeading(title: string, isModern: boolean): Paragraph {
  return new Paragraph({
    spacing: { before: 200, after: 80 },
    border: {
      bottom: {
        style: BorderStyle.SINGLE,
        size: 6,
        color: isModern ? "0D6E4F" : "111827",
      },
    },
    children: [
      new TextRun({
        text: title.toUpperCase(),
        bold: true,
        size: 21,
        color: isModern ? "0D6E4F" : "111827",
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
        color: "111827",
      }),
    ],
  });
}

/**
 * Builds an ATS-compliant single-column OOXML (.docx) buffer without layout tables or text boxes.
 */
export async function buildCvDocxBuffer(doc: CvDocument): Promise<Buffer> {
  const labels = getSectionLabels(doc.cvLocale);
  const isModern = doc.templateId === "modern-ats";
  const fontName = isModern ? "Calibri" : "Georgia";
  const children: Paragraph[] = [];

  if (shouldRenderPhoto(doc)) {
    const validatedPhoto = decodeValidatedPhoto(doc.photoDataUrl);
    if (validatedPhoto) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { after: 100 },
          children: [
            new ImageRun({
              type: validatedPhoto.type,
              data: validatedPhoto.data,
              transformation: { width: 72, height: 72 },
              altText: {
                name: "Profile Photo",
                title: doc.fullName,
                description: `Foto profil ${doc.fullName}`,
              },
            }),
          ],
        })
      );
    }
  }

  children.push(
    new Paragraph({
      alignment: isModern ? AlignmentType.LEFT : AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: doc.fullName,
          bold: true,
          size: 32,
          color: "111827",
        }),
      ],
    })
  );

  if (doc.headline.trim()) {
    children.push(
      new Paragraph({
        alignment: isModern ? AlignmentType.LEFT : AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: doc.headline.trim(),
            size: 22,
            color: isModern ? "0D6E4F" : "4B5563",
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
    .map((item) => item.trim())
    .filter(Boolean);

  children.push(
    new Paragraph({
      alignment: isModern ? AlignmentType.LEFT : AlignmentType.CENTER,
      spacing: { after: 140 },
      children: [
        new TextRun({
          text: contactItems.join("  |  "),
          size: 19,
          color: "4B5563",
        }),
      ],
    })
  );

  if (doc.summary.trim()) {
    children.push(createSectionHeading(labels.summary, isModern));
    children.push(
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({
            text: doc.summary.trim(),
            size: 20,
            color: "111827",
          }),
        ],
      })
    );
  }

  if (doc.experiences.length > 0) {
    children.push(createSectionHeading(labels.experiences, isModern));
    for (const exp of doc.experiences) {
      const companyLine = [exp.company, exp.location].filter(Boolean).join(", ");
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 20 },
          children: [
            new TextRun({ text: `${exp.role}`, bold: true, size: 21, color: "111827" }),
            new TextRun({ text: ` — ${companyLine}`, size: 20, color: "111827" }),
            new TextRun({ text: ` (${exp.period})`, italics: true, size: 19, color: "4B5563" }),
          ],
        })
      );
      for (const bullet of exp.highlights) {
        children.push(createBulletParagraph(bullet));
      }
    }
  }

  if (doc.educations.length > 0) {
    children.push(createSectionHeading(labels.educations, isModern));
    for (const edu of doc.educations) {
      const degreeLabel = [edu.degree, edu.fieldOfStudy].filter(Boolean).join(" ");
      const gpaPart = edu.gpa ? ` · ${labels.gpaLabel}: ${edu.gpa}` : "";
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 20 },
          children: [
            new TextRun({ text: edu.institution, bold: true, size: 21, color: "111827" }),
            new TextRun({ text: ` — ${degreeLabel}`, size: 20, color: "111827" }),
            new TextRun({
              text: ` (${edu.period}${gpaPart})`,
              italics: true,
              size: 19,
              color: "4B5563",
            }),
          ],
        })
      );
      for (const bullet of edu.highlights ?? []) {
        children.push(createBulletParagraph(bullet));
      }
    }
  }

  if (doc.organizations.length > 0) {
    children.push(createSectionHeading(labels.organizations, isModern));
    for (const org of doc.organizations) {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 20 },
          children: [
            new TextRun({ text: org.role, bold: true, size: 21, color: "111827" }),
            new TextRun({ text: ` — ${org.organization}`, size: 20, color: "111827" }),
            new TextRun({ text: ` (${org.period})`, italics: true, size: 19, color: "4B5563" }),
          ],
        })
      );
      for (const bullet of org.highlights) {
        children.push(createBulletParagraph(bullet));
      }
    }
  }

  if (doc.skills.length > 0) {
    children.push(createSectionHeading(labels.skills, isModern));
    children.push(
      new Paragraph({
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: doc.skills.join(" • "),
            size: 20,
            color: "111827",
          }),
        ],
      })
    );
  }

  if (doc.certifications.length > 0) {
    children.push(createSectionHeading(labels.certifications, isModern));
    for (const cert of doc.certifications) {
      children.push(createBulletParagraph(cert));
    }
  }

  const document = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: fontName,
            size: 20,
            color: "111827",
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
