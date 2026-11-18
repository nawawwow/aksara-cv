import { getSectionLabels, type CvDocument, type TemplateId } from "@/lib/cv-schema";

interface CvTemplateSectionsProps {
  doc: CvDocument;
  variant: TemplateId;
}

function SectionHeading({ title, isModern }: { title: string; isModern: boolean }) {
  return (
    <h2
      className={`mb-2 border-b pb-1 text-[12px] font-bold tracking-[0.08em] uppercase ${
        isModern ? "border-tertiary text-tertiary" : "border-primary text-primary"
      }`}
    >
      {title}
    </h2>
  );
}

/**
 * Shared single-column semantic CV sections rendered identically across Harvard and Modern ATS.
 */
export function CvTemplateSections({ doc, variant }: CvTemplateSectionsProps) {
  const labels = getSectionLabels(doc.cvLocale);
  const isModern = variant === "modern-ats";

  return (
    <div className="space-y-4 text-[13px] leading-[1.45] text-primary">
      {doc.summary.trim() ? (
        <section>
          <SectionHeading title={labels.summary} isModern={isModern} />
          <p className="whitespace-pre-line text-primary">{doc.summary.trim()}</p>
        </section>
      ) : null}

      {doc.experiences.length > 0 ? (
        <section>
          <SectionHeading title={labels.experiences} isModern={isModern} />
          <div className="space-y-3">
            {doc.experiences.map((exp) => (
              <div key={exp.id} className="cv-entry">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="font-semibold text-primary">
                    {exp.role}
                    {exp.company ? (
                      <span className="font-normal text-primary">
                        {" "}
                        — {exp.company}
                        {exp.location ? `, ${exp.location}` : ""}
                      </span>
                    ) : null}
                  </p>
                  <span className="text-[12px] text-secondary">{exp.period}</span>
                </div>
                {exp.highlights.length > 0 ? (
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {exp.highlights.map((bullet, idx) => (
                      <li key={`${exp.id}-b-${idx}`}>{bullet}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {doc.educations.length > 0 ? (
        <section>
          <SectionHeading title={labels.educations} isModern={isModern} />
          <div className="space-y-2.5">
            {doc.educations.map((edu) => (
              <div key={edu.id} className="cv-entry">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="font-semibold text-primary">
                    {edu.institution}
                    {edu.degree ? (
                      <span className="font-normal">
                        {" "}
                        — {[edu.degree, edu.fieldOfStudy].filter(Boolean).join(" ")}
                      </span>
                    ) : null}
                  </p>
                  <span className="text-[12px] text-secondary">
                    {edu.period}
                    {edu.gpa ? ` · ${labels.gpaLabel}: ${edu.gpa}` : ""}
                  </span>
                </div>
                {edu.highlights && edu.highlights.length > 0 ? (
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {edu.highlights.map((item, idx) => (
                      <li key={`${edu.id}-h-${idx}`}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {doc.organizations.length > 0 ? (
        <section>
          <SectionHeading title={labels.organizations} isModern={isModern} />
          <div className="space-y-2.5">
            {doc.organizations.map((org) => (
              <div key={org.id} className="cv-entry">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="font-semibold text-primary">
                    {org.role}
                    {org.organization ? (
                      <span className="font-normal"> — {org.organization}</span>
                    ) : null}
                  </p>
                  <span className="text-[12px] text-secondary">{org.period}</span>
                </div>
                {org.highlights.length > 0 ? (
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {org.highlights.map((bullet, idx) => (
                      <li key={`${org.id}-o-${idx}`}>{bullet}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {doc.skills.length > 0 ? (
        <section className="cv-entry">
          <SectionHeading title={labels.skills} isModern={isModern} />
          <p>{doc.skills.join(" • ")}</p>
        </section>
      ) : null}

      {doc.certifications.length > 0 ? (
        <section className="cv-entry">
          <SectionHeading title={labels.certifications} isModern={isModern} />
          <ul className="list-disc space-y-0.5 pl-5">
            {doc.certifications.map((cert, idx) => (
              <li key={`cert-${idx}`}>{cert}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
