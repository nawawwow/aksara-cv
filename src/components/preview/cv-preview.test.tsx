import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";
import { CvPreview } from "./index";

const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("CvPreview & A4SheetFrame", () => {
  it("renders sharp 0px A4 sheet without layout tables for Harvard template", () => {
    const sample = {
      ...SAMPLE_CV_DRAFTS[0]!,
      templateId: "harvard" as const,
      photoDataUrl: TINY_PNG,
    };

    const { container } = render(<CvPreview doc={sample} />);

    const sheet = container.querySelector("#aksara-a4-sheet");
    expect(sheet).not.toBeNull();
    expect(sheet?.className).toContain("rounded-none");
    expect(container.querySelectorAll("table").length).toBe(0);

    // Harvard template must strictly omit profile photo
    expect(screen.queryByRole("img", { name: /Foto profil/i })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Raka Pratama" })).toBeInTheDocument();
    expect(screen.getByText("Pengalaman Kerja")).toBeInTheDocument();
  });

  it("renders profile photo only in modern-ats and switches section headings between id and en", () => {
    const modernEn = {
      ...SAMPLE_CV_DRAFTS[2]!,
      templateId: "modern-ats" as const,
      cvLocale: "en" as const,
      photoDataUrl: TINY_PNG,
    };

    render(<CvPreview doc={modernEn} />);

    expect(screen.getByRole("img", { name: /Foto profil/i })).toBeInTheDocument();
    expect(screen.getByText("Work Experience")).toBeInTheDocument();
    expect(screen.getByText("Education")).toBeInTheDocument();
    expect(screen.getByText("Skills")).toBeInTheDocument();
  });

  it("shows page density warning when CV text exceeds single-page estimate", () => {
    const denseCv = {
      ...SAMPLE_CV_DRAFTS[0]!,
      summary: "Pengalaman sangat lengkap. ".repeat(160),
    };

    render(<CvPreview doc={denseCv} />);
    expect(screen.getByText(/lebih dari 1 halaman A4/i)).toBeInTheDocument();
  });
});
