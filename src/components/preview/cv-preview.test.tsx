import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SAMPLE_CV_DRAFTS, createEmptyCvDraft } from "@/lib/cv-fixtures";
import { A4SheetFrame, CvPreview } from "./index";

describe("CvPreview & A4SheetFrame (Pure Harvard)", () => {
  it("renders Pure Harvard single-column A4 document without photos or layout tables", () => {
    const sample = SAMPLE_CV_DRAFTS[0]!;

    const { container } = render(<CvPreview doc={sample} />);

    const sheet = container.querySelector("#aksara-a4-sheet");
    expect(sheet).not.toBeNull();
    expect(container.querySelectorAll("table").length).toBe(0);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Raka Pratama" })).toBeInTheDocument();
    expect(screen.getByText("Pengalaman Kerja")).toBeInTheDocument();
    expect(screen.getByText("Proyek")).toBeInTheDocument();
  });

  it("switches section headings to English and omits hidden or empty placeholder sections", () => {
    const enDoc = {
      ...SAMPLE_CV_DRAFTS[0]!,
      cvLocale: "en" as const,
      hiddenSections: ["organizations" as const],
    };

    render(<CvPreview doc={enDoc} />);

    expect(screen.getByText("Work Experience")).toBeInTheDocument();
    expect(screen.getByText("Projects")).toBeInTheDocument();
    expect(screen.getByText("Education")).toBeInTheDocument();
    expect(screen.getByText("Skills")).toBeInTheDocument();
    expect(screen.queryByText("Leadership & Organizations")).not.toBeInTheDocument();
  });

  it("omits untouched empty placeholder entries from empty starter drafts during print", () => {
    const blank = createEmptyCvDraft({ fullName: "Ahmad Nawawi" });
    render(<CvPreview doc={blank} />);

    expect(screen.getByRole("heading", { level: 1, name: "Ahmad Nawawi" })).toBeInTheDocument();
    expect(screen.queryByText("Pengalaman Kerja")).not.toBeInTheDocument();
    expect(screen.queryByText("Proyek")).not.toBeInTheDocument();
  });

  it("renders CV sections in custom sectionOrder while respecting hidden sections", () => {
    const customDoc = {
      ...SAMPLE_CV_DRAFTS[0]!,
      sectionOrder: [
        "educations" as const,
        "skills" as const,
        "experiences" as const,
        "projects" as const,
        "summary" as const,
        "organizations" as const,
        "certifications" as const,
      ],
      hiddenSections: ["organizations" as const],
    };

    const { container } = render(<CvPreview doc={customDoc} />);
    const renderedKeys = Array.from(container.querySelectorAll("section[data-section-key]")).map(
      (el) => el.getAttribute("data-section-key")
    );

    expect(renderedKeys).toEqual([
      "educations",
      "skills",
      "experiences",
      "projects",
      "summary",
      "certifications",
    ]);
  });

  it("shows page density warning in A4SheetFrame when CV text exceeds single-page estimate", () => {
    const denseCv = {
      ...SAMPLE_CV_DRAFTS[0]!,
      summary: "Pengalaman sangat lengkap. ".repeat(160),
    };

    render(
      <A4SheetFrame doc={denseCv}>
        <p>{denseCv.summary}</p>
      </A4SheetFrame>
    );
    expect(screen.getByText(/melebihi 1 halaman A4/i)).toBeInTheDocument();
  });
});
