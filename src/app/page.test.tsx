import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "./page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

describe("HomePage (/)", () => {
  it("opens directly into the clean Google Docs-style Harvard inline CV editor", async () => {
    const page = await HomePage({ searchParams: Promise.resolve({}) });
    const { container } = render(page);

    expect(container.querySelector("#aksara-a4-editor-sheet")).not.toBeNull();
    expect(screen.getByLabelText("Nama Lengkap")).toBeInTheDocument();
    expect(screen.getAllByText("Professional Summary").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Work Experience").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("button", { name: /^EN$/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Unduh PDF/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Unduh DOCX/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Skor ATS/i })).toBeInTheDocument();
    expect(screen.getByTestId("a4-page-count-badge")).toHaveTextContent("1 Hal. A4");

    // Removed chrome copy & standalone /cek-ats link must stay absent
    expect(screen.queryByText(/PURE HARVARD/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Tersimpan otomatis di browser/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Klik teks mana saja/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Cek ATS File/i })).not.toBeInTheDocument();
  });
});
