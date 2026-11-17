import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "./page";

describe("HomePage", () => {
  it("renders Indonesian hero copy and zero-paywall primary CTA", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /Tulis CV berstandar Harvard/i,
      })
    ).toBeInTheDocument();

    const ctaLink = screen.getByRole("link", { name: /Mulai Buat CV Sekarang/i });
    expect(ctaLink).toHaveAttribute("href", "/buat-cv");
  });
});
