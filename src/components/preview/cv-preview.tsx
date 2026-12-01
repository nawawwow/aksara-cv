import { sanitizeCvForExport, toSafeHref, type CvDocument } from "@/lib/cv-schema";
import { CvTemplateSections } from "./cv-sections";

export interface CvPreviewProps {
  doc: CvDocument;
  printOnly?: boolean;
}

/**
 * Pure Harvard semantic A4 document renderer (Source Serif 4, no photo, crisp clickable links).
 * Used as the clean vector print mirror (#aksara-a4-print-sheet) for @media print PDF export.
 */
export function CvPreview({ doc, printOnly = false }: CvPreviewProps) {
  const cleanDoc = sanitizeCvForExport(doc);

  const contactParts: Array<{ label: string; href?: string }> = [];

  if (cleanDoc.contact.location) {
    contactParts.push({ label: cleanDoc.contact.location });
  }
  if (cleanDoc.contact.phone) {
    contactParts.push({
      label: cleanDoc.contact.phone,
      href: `tel:${cleanDoc.contact.phone.replace(/[^\d+]/g, "")}`,
    });
  }
  if (cleanDoc.contact.email) {
    contactParts.push({
      label: cleanDoc.contact.email,
      href: `mailto:${cleanDoc.contact.email}`,
    });
  }
  const linkedinHref = toSafeHref(cleanDoc.contact.linkedin);
  if (linkedinHref && cleanDoc.contact.linkedin) {
    contactParts.push({
      label: cleanDoc.contact.linkedin.replace(/^https?:\/\/(www\.)?/i, ""),
      href: linkedinHref,
    });
  }
  const portfolioHref = toSafeHref(cleanDoc.contact.portfolio);
  if (portfolioHref && cleanDoc.contact.portfolio) {
    contactParts.push({
      label: cleanDoc.contact.portfolio.replace(/^https?:\/\/(www\.)?/i, ""),
      href: portfolioHref,
    });
  }

  return (
    <article
      id={printOnly ? "aksara-a4-print-sheet" : "aksara-a4-sheet"}
      aria-label="Pratinjau Cetak CV Harvard A4"
      className={`${
        printOnly
          ? "hidden print:block"
          : "min-h-[1123px] w-[794px] border border-outline bg-surface px-[57px] py-[53px] shadow-[var(--shadow-a4)]"
      } font-harvard text-black`}
    >
      <header className="mb-4 border-b border-black pb-2.5 text-center">
        <h1 className="text-[25px] leading-[1.2] font-bold tracking-[0.06em] text-black uppercase">
          {cleanDoc.fullName || "NAMA LENGKAP"}
        </h1>

        {cleanDoc.headline ? (
          <p className="mt-0.5 text-[12.5px] leading-snug text-black italic">{cleanDoc.headline}</p>
        ) : null}

        {contactParts.length > 0 ? (
          <p className="mt-1 flex flex-wrap justify-center gap-x-1.5 gap-y-0.5 text-[11px] leading-snug text-black">
            {contactParts.map((item, idx) => (
              <span key={`${item.label}-${idx}`} className="inline-flex items-baseline gap-1.5">
                {item.href ? (
                  <a
                    href={item.href}
                    target={item.href.startsWith("http") ? "_blank" : undefined}
                    rel={item.href.startsWith("http") ? "noopener noreferrer" : undefined}
                    className="text-black no-underline hover:underline"
                  >
                    {item.label}
                  </a>
                ) : (
                  <span>{item.label}</span>
                )}
                {idx < contactParts.length - 1 ? <span aria-hidden="true">·</span> : null}
              </span>
            ))}
          </p>
        ) : null}
      </header>

      <CvTemplateSections doc={cleanDoc} />
    </article>
  );
}
