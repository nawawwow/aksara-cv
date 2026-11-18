import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import TemplateAtsPage from "./page";

describe("TemplateAtsPage (/template-ats)", () => {
  it("renders Harvard ATS and Modern ATS options with live A4 preview and direct editor links", () => {
    const { container } = render(<TemplateAtsPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /Galeri Template CV ATS/i })
    ).toBeInTheDocument();

    expect(container.querySelector("#aksara-a4-sheet")).not.toBeNull();

    const modernButton = screen.getByRole("button", { name: /Pratinjau Modern ATS/i });
    fireEvent.click(modernButton);
    expect(modernButton).toHaveAttribute("aria-pressed", "true");

    const enToggle = screen.getByRole("button", { name: /Bahasa Inggris/i });
    fireEvent.click(enToggle);
    expect(screen.getByText("Work Experience")).toBeInTheDocument();

    const useTemplateLinks = screen.getAllByRole("link", { name: /Gunakan Template/i });
    expect(useTemplateLinks.length).toBeGreaterThanOrEqual(2);
    expect(useTemplateLinks[0]).toHaveAttribute(
      "href",
      expect.stringContaining("/buat-cv?template=")
    );
  });
});
