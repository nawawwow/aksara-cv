import type { ReactNode } from "react";
import {
  getOrderedSectionKeys,
  getSectionLabels,
  isSectionVisible,
  type CvDocument,
  type CvSectionKey,
} from "@/lib/cv-schema";

interface CvTemplateSectionsProps {
  doc: CvDocument;
}

function SectionHeading({ title }: { title: string }) {
  return (
    <h2 className="mb-1.5 border-b border-black pb-0.5 text-[12px] leading-[1.35] font-bold tracking-[0.09em] text-black uppercase">
      {title}
    </h2>
  );
}

/**
 * Pure Harvard single-column semantic CV sections used for @media print rendering and read-only preview.
 * Typography, line heights, gaps, and bullet-level break rules match HarvardInlineSheet 1:1.
 */
export function CvTemplateSections({ doc }: CvTemplateSectionsProps) {
  const labels = getSectionLabels(doc.cvLocale);
  const orderedSections = getOrderedSectionKeys(doc);

  const renderSection = (key: CvSectionKey): ReactNode => {
    if (!isSectionVisible(doc, key)) return null;

    switch (key) {
      case "summary":
        return doc.summary ? (
          <section key="summary" data-section-key="summary">
            <SectionHeading title={labels.summary} />
            <p className="whitespace-pre-line text-black">{doc.summary}</p>
          </section>
        ) : null;

      case "experiences":
        return doc.experiences.length > 0 ? (
          <section key="experiences" data-section-key="experiences">
            <SectionHeading title={labels.experiences} />
            <div className="space-y-3">
              {doc.experiences.map((exp) => (
                <div key={exp.id} className="cv-entry">
                  <div className="cv-entry-header">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-[12px] leading-snug font-bold text-black">
                        {exp.company}
                      </h3>
                      {exp.location ? (
                        <span className="shrink-0 text-[11px] leading-snug text-black">
                          {exp.location}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[11.5px] leading-snug font-semibold text-black italic">
                        {exp.role}
                      </p>
                      {exp.period ? (
                        <span className="shrink-0 text-[11px] leading-snug text-black italic">
                          {exp.period}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {exp.highlights.length > 0 ? (
                    <ul className="mt-1 ml-4 list-disc space-y-0.5">
                      {exp.highlights.map((bullet, idx) => (
                        <li key={`${exp.id}-b-${idx}`}>{bullet}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : null;

      case "projects":
        return doc.projects.length > 0 ? (
          <section key="projects" data-section-key="projects">
            <SectionHeading title={labels.projects} />
            <div className="space-y-3">
              {doc.projects.map((proj) => (
                <div key={proj.id} className="cv-entry">
                  <div className="cv-entry-header">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-[12px] leading-snug font-bold text-black">{proj.name}</h3>
                      {proj.context ? (
                        <span className="shrink-0 text-[11px] leading-snug text-black">
                          {proj.context}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[11.5px] leading-snug font-semibold text-black italic">
                        {proj.role}
                      </p>
                      {proj.period ? (
                        <span className="shrink-0 text-[11px] leading-snug text-black italic">
                          {proj.period}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {proj.highlights.length > 0 ? (
                    <ul className="mt-1 ml-4 list-disc space-y-0.5">
                      {proj.highlights.map((bullet, idx) => (
                        <li key={`${proj.id}-p-${idx}`}>{bullet}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : null;

      case "educations":
        return doc.educations.length > 0 ? (
          <section key="educations" data-section-key="educations">
            <SectionHeading title={labels.educations} />
            <div className="space-y-2.5">
              {doc.educations.map((edu) => {
                const degreeLine = [edu.degree, edu.fieldOfStudy].filter(Boolean).join(" ");
                const rightMeta = [
                  edu.gpa ? `${labels.gpaLabel}: ${edu.gpa.replace(/^(IPK|GPA)[:\s]*/i, "")}` : "",
                  edu.period,
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <div key={edu.id} className="cv-entry">
                    <div className="cv-entry-header">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-[12px] leading-snug font-bold text-black">
                          {edu.institution}
                        </h3>
                        {edu.location ? (
                          <span className="shrink-0 text-[11px] leading-snug text-black">
                            {edu.location}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-[11.5px] leading-snug font-semibold text-black italic">
                          {degreeLine}
                        </p>
                        {rightMeta ? (
                          <span className="shrink-0 text-[11px] leading-snug text-black italic">
                            {rightMeta}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    {edu.highlights && edu.highlights.length > 0 ? (
                      <ul className="mt-1 ml-4 list-disc space-y-0.5">
                        {edu.highlights.map((item, idx) => (
                          <li key={`${edu.id}-h-${idx}`}>{item}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        ) : null;

      case "organizations":
        return doc.organizations.length > 0 ? (
          <section key="organizations" data-section-key="organizations">
            <SectionHeading title={labels.organizations} />
            <div className="space-y-2.5">
              {doc.organizations.map((org) => (
                <div key={org.id} className="cv-entry">
                  <div className="cv-entry-header">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-[12px] leading-snug font-bold text-black">
                        {org.organization}
                      </h3>
                      {org.location ? (
                        <span className="shrink-0 text-[11px] leading-snug text-black">
                          {org.location}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[11.5px] leading-snug font-semibold text-black italic">
                        {org.role}
                      </p>
                      {org.period ? (
                        <span className="shrink-0 text-[11px] leading-snug text-black italic">
                          {org.period}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {org.highlights.length > 0 ? (
                    <ul className="mt-1 ml-4 list-disc space-y-0.5">
                      {org.highlights.map((bullet, idx) => (
                        <li key={`${org.id}-o-${idx}`}>{bullet}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : null;

      case "skills":
        return doc.skills.length > 0 ? (
          <section key="skills" data-section-key="skills" className="cv-entry-keep">
            <SectionHeading title={labels.skills} />
            <p>{doc.skills.join(", ")}</p>
          </section>
        ) : null;

      case "certifications":
        return doc.certifications.length > 0 ? (
          <section key="certifications" data-section-key="certifications">
            <SectionHeading title={labels.certifications} />
            <ul className="ml-4 list-disc space-y-0.5">
              {doc.certifications.map((cert, idx) => (
                <li key={`cert-${idx}`}>{cert}</li>
              ))}
            </ul>
          </section>
        ) : null;
    }
  };

  return (
    <div className="space-y-3.5 text-[11.5px] leading-[1.45] text-black">
      {orderedSections.map((key) => renderSection(key))}
    </div>
  );
}
