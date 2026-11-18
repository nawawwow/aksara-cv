import { shouldRenderPhoto, type CvDocument } from "@/lib/cv-schema";
import { A4SheetFrame } from "./a4-sheet-frame";
import { CvTemplateSections } from "./cv-sections";

function isSafeHttpUrl(value?: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export interface CvPreviewProps {
  doc: CvDocument;
}

/**
 * Real-time A4 print-ready CV preview supporting Harvard ATS (no photo) and Modern ATS.
 */
export function CvPreview({ doc }: CvPreviewProps) {
  const isModern = doc.templateId === "modern-ats";
  const showPhoto = shouldRenderPhoto(doc);

  const contactParts: Array<{ label: string; href?: string }> = [
    { label: doc.contact.location },
    { label: doc.contact.phone },
    { label: doc.contact.email },
  ].filter((item) => item.label.trim().length > 0);

  if (isSafeHttpUrl(doc.contact.linkedin)) {
    contactParts.push({
      label: doc.contact.linkedin!.replace(/^https?:\/\/(www\.)?/i, ""),
      href: doc.contact.linkedin,
    });
  }
  if (isSafeHttpUrl(doc.contact.portfolio)) {
    contactParts.push({
      label: doc.contact.portfolio!.replace(/^https?:\/\/(www\.)?/i, ""),
      href: doc.contact.portfolio,
    });
  }

  return (
    <A4SheetFrame doc={doc}>
      <header
        className={`mb-5 border-b pb-4 ${
          isModern ? "border-tertiary/30 text-left" : "border-primary/20 text-center"
        }`}
      >
        <div
          className={`flex gap-4 ${
            isModern ? "flex-row items-center justify-start" : "flex-col items-center"
          }`}
        >
          {showPhoto && doc.photoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- Inline data URL required for synchronous @media print rendering
            <img
              src={doc.photoDataUrl}
              alt={`Foto profil ${doc.fullName}`}
              className="h-20 w-20 shrink-0 rounded-sm border border-outline object-cover"
            />
          ) : null}

          <div className="space-y-1">
            <h1
              className={`text-[24px] leading-tight font-bold tracking-[-0.01em] text-primary ${
                isModern ? "font-sans" : "font-serif text-[28px]"
              }`}
            >
              {doc.fullName || "Nama Lengkap Anda"}
            </h1>

            {doc.headline.trim() ? (
              <p
                className={`text-[14px] font-medium ${
                  isModern ? "text-tertiary" : "text-secondary"
                }`}
              >
                {doc.headline.trim()}
              </p>
            ) : null}

            {contactParts.length > 0 ? (
              <p
                className={`flex flex-wrap gap-x-2 gap-y-0.5 text-[12px] text-secondary ${
                  isModern ? "justify-start" : "justify-center"
                }`}
              >
                {contactParts.map((item, idx) => (
                  <span key={`${item.label}-${idx}`}>
                    {idx > 0 ? <span className="mr-2 text-outline">|</span> : null}
                    {item.href ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline decoration-outline underline-offset-2"
                      >
                        {item.label}
                      </a>
                    ) : (
                      item.label
                    )}
                  </span>
                ))}
              </p>
            ) : null}
          </div>
        </div>
      </header>

      <CvTemplateSections doc={doc} variant={doc.templateId} />
    </A4SheetFrame>
  );
}
