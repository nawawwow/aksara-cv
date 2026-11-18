import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "./page";

describe("HomePage", () => {
  it("renders Indonesian hero copy, zero-paywall promises, and primary navigation links", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /Tulis CV berstandar Harvard/i,
      })
    ).toBeInTheDocument();

    const ctaLink = screen.getByRole("link", { name: /Mulai Buat CV Sekarang/i });
    expect(ctaLink).toHaveAttribute("href", "/buat-cv");

    expect(screen.getByRole("link", { name: /Uji CV Anda dengan Job Desc/i })).toHaveAttribute(
      "href",
      "/cek-ats"
    );
    expect(screen.getByRole("link", { name: /Lihat Semua Template ATS/i })).toHaveAttribute(
      "href",
      "/template-ats"
    );
    expect(screen.getByText(/Tanpa Paywall Saat Unduh/i)).toBeInTheDocument();
  });
});
