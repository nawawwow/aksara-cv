import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  AksaraLogo,
  AksaraMark,
  AlertBanner,
  AtsBadge,
  Button,
  DossierCard,
  Input,
  Textarea,
} from "./index";

describe("DESIGN.md UI primitives", () => {
  it("renders Button with 44px minimum height and triggers clicks unless disabled", () => {
    const onClick = vi.fn();
    render(
      <>
        <Button variant="primary" onClick={onClick}>
          Unduh PDF Gratis
        </Button>
        <Button variant="secondary" disabled onClick={onClick}>
          Nonaktif
        </Button>
      </>
    );

    const primary = screen.getByRole("button", { name: "Unduh PDF Gratis" });
    expect(primary.className).toContain("min-h-[44px]");
    expect(primary.className).toContain("bg-tertiary");
    expect(primary.className).toContain("rounded-sm");

    fireEvent.click(primary);
    expect(onClick).toHaveBeenCalledTimes(1);

    const disabledBtn = screen.getByRole("button", { name: "Nonaktif" });
    fireEvent.click(disabledBtn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("associates Input and Textarea labels with accessible error descriptions", () => {
    render(
      <>
        <Input label="Nama Lengkap" error="Nama lengkap wajib diisi." />
        <Textarea label="Ringkasan Profil" helperText="Tulis 2–3 kalimat singkat." />
      </>
    );

    const nameInput = screen.getByLabelText("Nama Lengkap");
    expect(nameInput).toHaveAttribute("aria-invalid", "true");
    expect(nameInput.className).toContain("min-h-[44px]");
    expect(screen.getByText("Nama lengkap wajib diisi.")).toBeInTheDocument();

    const summaryTextarea = screen.getByLabelText("Ringkasan Profil");
    expect(summaryTextarea).not.toHaveAttribute("aria-invalid");
    expect(screen.getByText("Tulis 2–3 kalimat singkat.")).toBeInTheDocument();
  });

  it("renders DossierCard, AtsBadge with tabular-metric, and AlertBanner roles", () => {
    render(
      <>
        <DossierCard title="Telemetri ATS" description="Skor real-time">
          <AtsBadge variant="pass">ATS 94/100</AtsBadge>
          <AtsBadge variant="warn">2 Kata Kunci Hilang</AtsBadge>
        </DossierCard>
        <AlertBanner variant="error">Gagal mengekspor dokumen.</AlertBanner>
        <AlertBanner variant="info">Draf tersimpan otomatis.</AlertBanner>
      </>
    );

    expect(screen.getByText("Telemetri ATS")).toBeInTheDocument();
    const passBadge = screen.getByText("ATS 94/100");
    expect(passBadge.className).toContain("tabular-metric");
    expect(passBadge.className).toContain("font-mono");
    expect(passBadge.className).toContain("rounded-full");

    expect(screen.getByRole("alert")).toHaveTextContent("Gagal mengekspor dokumen.");
    expect(screen.getByRole("status")).toHaveTextContent("Draf tersimpan otomatis.");
  });

  it("renders AksaraLogo and AksaraMark with WCAG-calibrated emerald accents", () => {
    const { container } = render(
      <>
        <AksaraLogo size="md" />
        <AksaraMark variant="mark" theme="light" size={32} />
        <AksaraMark variant="mark" theme="mono" size={24} />
      </>
    );

    expect(screen.getByText("Aksara")).toBeInTheDocument();
    expect(screen.getByText("CV")).toBeInTheDocument();

    const svgs = container.querySelectorAll("svg");
    expect(svgs).toHaveLength(3);
    // Badge on dark #111827 tile uses calibrated #24B47E (6.68:1 AA)
    expect(svgs[0]?.innerHTML).toContain("#24B47E");
    // Open mark on light paper uses #0D6E4F (6.25:1 AA)
    expect(svgs[1]?.innerHTML).toContain("#0D6E4F");
    // Monochrome mark uses single #111827 ink with zero emerald
    expect(svgs[2]?.innerHTML).not.toContain("#0D6E4F");
    expect(svgs[2]?.innerHTML).not.toContain("#24B47E");
  });

  it("supports responsive AksaraLogo sizing for compact 360px mobile and desktop headers", () => {
    const { container } = render(<AksaraLogo size="responsive" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveClass("h-7", "w-7", "md:h-9", "md:w-9");
  });
});
