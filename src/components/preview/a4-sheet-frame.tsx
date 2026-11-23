"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertBanner } from "@/components/ui";
import { sanitizeCvForExport, type CvDocument } from "@/lib/cv-schema";

const A4_HEIGHT_PX = 1123;
const DENSITY_CHAR_THRESHOLD = 3200;

/**
 * Estimates whether non-empty CV content likely exceeds a single A4 portrait page.
 */
export function estimatePageOverflow(rawDoc: CvDocument): boolean {
  const doc = sanitizeCvForExport(rawDoc);
  const charCount =
    doc.summary.length +
    doc.skills.join(" ").length +
    doc.certifications.join(" ").length +
    doc.experiences.reduce(
      (acc, exp) => acc + exp.role.length + exp.company.length + exp.highlights.join(" ").length,
      0
    ) +
    doc.projects.reduce(
      (acc, proj) => acc + proj.name.length + proj.role.length + proj.highlights.join(" ").length,
      0
    ) +
    doc.educations.reduce(
      (acc, edu) =>
        acc + edu.institution.length + edu.degree.length + (edu.highlights ?? []).join(" ").length,
      0
    ) +
    doc.organizations.reduce(
      (acc, org) =>
        acc + org.role.length + org.organization.length + org.highlights.join(" ").length,
      0
    );

  const entryCount =
    doc.experiences.length + doc.projects.length + doc.educations.length + doc.organizations.length;

  return charCount > DENSITY_CHAR_THRESHOLD || entryCount > 9;
}

export interface A4SheetFrameProps {
  doc: CvDocument;
  children: ReactNode;
}

/**
 * Physical A4 dossier sheet container enforcing sharp 0px print edges and overflow notice.
 */
export function A4SheetFrame({ doc, children }: A4SheetFrameProps) {
  const sheetRef = useRef<HTMLElement>(null);
  const [domOverflow, setDomOverflow] = useState(false);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const measure = () => {
      setDomOverflow(el.scrollHeight > A4_HEIGHT_PX + 24);
    };

    const rafId = window.requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [doc]);

  const showOverflowWarning = domOverflow || estimatePageOverflow(doc);

  return (
    <div className="space-y-3">
      {showOverflowWarning ? (
        <AlertBanner variant="warning" className="no-print">
          Estimasi konten melebihi 1 halaman A4. Pertimbangkan meringkas poin lama jika Anda
          menargetkan CV 1 halaman.
        </AlertBanner>
      ) : null}

      <article
        id="aksara-a4-sheet"
        ref={sheetRef}
        aria-label="Pratinjau Dokumen CV A4"
        className="mx-auto min-h-[1123px] w-full max-w-[794px] rounded-none border border-outline bg-surface p-7 text-on-surface shadow-[var(--shadow-a4)] sm:p-11"
      >
        {children}
      </article>
    </div>
  );
}
