import { describe, expect, it } from "vitest";
import { createEmptyCvDraft, SAMPLE_CV_DRAFTS } from "./cv-fixtures";
import {
  extractTranslatablePayload,
  mergeTranslatedFieldsIntoCv,
  translateCvRequestSchema,
  type TranslatedCvPayload,
} from "./ai-translate";

describe("ai-translate domain helpers", () => {
  it("extracts only populated translatable fields while excluding sensitive contacts and empty scaffolds", () => {
    const blank = createEmptyCvDraft();
    const blankPayload = extractTranslatablePayload(blank);
    expect(blankPayload.experiences).toEqual([]);
    expect(blankPayload.projects).toEqual([]);
    expect(blankPayload.educations).toEqual([]);
    expect(blankPayload.organizations).toEqual([]);
    expect(blankPayload.skills).toEqual([]);
    expect(blankPayload.certifications).toEqual([]);

    const sample = structuredClone(SAMPLE_CV_DRAFTS[0]!);
    const extracted = extractTranslatablePayload(sample);
    expect(extracted.headline).toBe(sample.headline);
    expect(extracted.contactLocation).toBe(sample.contact.location);
    expect(extracted.experiences).toHaveLength(sample.experiences.length);
    expect(extracted.experiences[0]?.id).toBe(sample.experiences[0]?.id);
    expect(extracted.experiences[0]?.companyReadOnly).toBe(sample.experiences[0]?.company);
    // Sensitive channels must never leak into the translation prompt payload
    expect(JSON.stringify(extracted)).not.toContain(sample.contact.email);
    expect(JSON.stringify(extracted)).not.toContain(sample.contact.phone);
    expect(JSON.stringify(extracted)).not.toContain(sample.contact.linkedin);
  });

  it("merges translated entries deterministically by id while strictly preserving verbatim facts and structure", () => {
    const original = structuredClone(SAMPLE_CV_DRAFTS[0]!);
    original.hiddenSections = ["organizations"];
    original.sectionOrder = [
      "summary",
      "skills",
      "experiences",
      "projects",
      "educations",
      "organizations",
      "certifications",
    ];
    // Append an untouched blank experience scaffold to confirm it stays intact
    original.experiences.push({
      id: "blank-exp-scaffold",
      company: "",
      role: "",
      location: "",
      period: "",
      highlights: [""],
    });

    const exp0 = original.experiences[0]!;
    const exp1 = original.experiences[1]!;
    const edu0 = original.educations[0]!;
    const proj0 = original.projects[0]!;

    // Intentionally return experiences in reversed order to prove ID-locked matching works
    const translated: TranslatedCvPayload = {
      headline: "Full-Stack Software Engineer · React, TypeScript & Node.js",
      contactLocation: "South Jakarta, Indonesia",
      summary: "Software Engineer with 3+ years of production web engineering experience.",
      experiences: [
        {
          id: exp1.id,
          role: "Junior Web Developer",
          location: "Bandung",
          period: "Jul 2022 – Dec 2023",
          highlights: ["• Built internal dashboard modules reducing manual reporting time by 40%."],
        },
        {
          id: exp0.id,
          role: "Frontend Engineer",
          location: "Jakarta",
          period: "Jan 2024 – Present",
          highlights: [
            "- Reduced checkout load time by 38% through Next.js code-splitting.",
            "Engineered WCAG 2.2 AA UI component system across 4 product teams.",
            "Increased automated test coverage from 42% to 86% using Vitest and Playwright.",
          ],
        },
      ],
      projects: [
        {
          id: proj0.id,
          name: proj0.name,
          role: "Solo Full-Stack Engineer",
          context: "Personal Project",
          period: "2024",
          highlights: ["Architected local-first ATS resume builder with 1:1 A4 export parity."],
        },
      ],
      educations: [
        {
          id: edu0.id,
          degree: "B.Sc.",
          fieldOfStudy: "Computer Science",
          location: "Bandung",
          period: "2018 – 2022",
          highlights: ["Cum Laude honors graduate."],
        },
      ],
      organizations: [],
      skills: ["TypeScript", "React", "Next.js", "Project Management"],
      certifications: ["AWS Certified Cloud Practitioner (2024)"],
    };

    const merged = mergeTranslatedFieldsIntoCv(original, translated, "en");

    expect(merged.cvLocale).toBe("en");
    expect(merged.templateId).toBe("harvard");
    expect(merged.hiddenSections).toEqual(["organizations"]);
    expect(merged.sectionOrder).toEqual(original.sectionOrder);
    // Verbatim protected fields
    expect(merged.fullName).toBe(original.fullName);
    expect(merged.contact.email).toBe(original.contact.email);
    expect(merged.contact.phone).toBe(original.contact.phone);
    expect(merged.contact.linkedin).toBe(original.contact.linkedin);
    expect(merged.contact.portfolio).toBe(original.contact.portfolio);
    expect(merged.contact.location).toBe("South Jakarta, Indonesia");

    // Matched strictly by ID, original order preserved, company verbatim, bullet markers stripped
    expect(merged.experiences).toHaveLength(original.experiences.length);
    expect(merged.experiences[0]?.id).toBe(exp0.id);
    expect(merged.experiences[0]?.company).toBe(exp0.company);
    expect(merged.experiences[0]?.role).toBe("Frontend Engineer");
    expect(merged.experiences[0]?.highlights[0]).toBe(
      "Reduced checkout load time by 38% through Next.js code-splitting."
    );
    expect(merged.experiences[1]?.id).toBe(exp1.id);
    expect(merged.experiences[1]?.company).toBe(exp1.company);
    expect(merged.experiences[1]?.highlights[0]).toBe(
      "Built internal dashboard modules reducing manual reporting time by 40%."
    );
    // Blank scaffold kept untouched
    expect(merged.experiences[2]?.id).toBe("blank-exp-scaffold");
    expect(merged.experiences[2]?.company).toBe("");

    // Education institution & GPA preserved verbatim
    expect(merged.educations[0]?.institution).toBe(edu0.institution);
    expect(merged.educations[0]?.gpa).toBe(edu0.gpa);
    expect(merged.educations[0]?.degree).toBe("B.Sc.");
    expect(merged.educations[0]?.fieldOfStudy).toBe("Computer Science");
  });

  it("permissively accepts mid-edit drafts with partial contact strings while neutralizing dangerous URI schemes", () => {
    const draft = createEmptyCvDraft({
      fullName: "Nadia Putri",
      contact: {
        email: "nadia@",
        phone: "+62 812",
        location: "Jakarta",
        linkedin: "javascript:alert(1)",
        portfolio: "nadiaputri",
      },
    });

    const parsed = translateCvRequestSchema.safeParse({
      document: draft,
      targetLocale: "id",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.document.contact.email).toBe("nadia@");
      expect(parsed.data.document.contact.linkedin).toBe("");
      expect(parsed.data.document.contact.portfolio).toBe("nadiaputri");
    }
  });

  it("accepts optional currentPageCount and normalizes non-Latin PDF-unsafe glyphs during merge", () => {
    const sample = structuredClone(SAMPLE_CV_DRAFTS[0]!);
    const parsed = translateCvRequestSchema.safeParse({
      document: sample,
      targetLocale: "id",
      currentPageCount: 1,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.currentPageCount).toBe(1);
    }

    const exp0 = sample.experiences[0]!;
    const merged = mergeTranslatedFieldsIntoCv(
      sample,
      {
        headline: "Engineer EN↔ID · Web → Mobile",
        contactLocation: "Jakarta",
        summary: "Membangun layanan API berlatensi ≤16ms dengan reliabilitas ≥99.9%.",
        experiences: [
          {
            id: exp0.id,
            role: "Frontend Engineer",
            location: "Jakarta",
            period: "Jan 2024 – Sekarang",
            highlights: ["Merancang fitur EN↔ID dan menurunkan latensi ≤16ms untuk ★ produk inti."],
          },
        ],
        projects: [],
        educations: [],
        organizations: [],
        skills: ["EN↔ID Localization"],
        certifications: ["★ Best Engineer"],
      },
      "id"
    );

    expect(merged.headline).toBe("Engineer EN/ID · Web -> Mobile");
    expect(merged.summary).toContain("<=16ms");
    expect(merged.summary).toContain(">=99.9%");
    expect(merged.experiences[0]?.highlights[0]).toContain("EN/ID");
    expect(merged.experiences[0]?.highlights[0]).toContain("<=16ms");
    expect(merged.experiences[0]?.highlights[0]).toContain("* produk inti");
    expect(merged.skills).toEqual(["EN/ID Localization"]);
    expect(merged.certifications).toEqual(["* Best Engineer"]);
  });
});
