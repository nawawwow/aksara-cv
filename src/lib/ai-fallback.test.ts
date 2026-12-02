import { describe, expect, it } from "vitest";
import { buildLocalBulletSuggestions } from "./ai-fallback";

describe("buildLocalBulletSuggestions", () => {
  it("rewrites passive Indonesian notes into active-verb ATS bullets", () => {
    const suggestions = buildLocalBulletSuggestions({
      role: "Admin Operasional",
      rawText: "Mengurus data gudang harian dan rekap invoice pakai excel",
      targetKeywords: ["Rekonsiliasi Stok", "Microsoft Excel"],
    });

    expect(suggestions.length).toBe(2);
    expect(suggestions[0]).toMatch(/^(Mengelola|Mengoptimalkan|Mengkoordinasikan)/);
    expect(suggestions.join(" ")).toContain("Microsoft Excel");
  });

  it("preserves existing numeric metrics instead of duplicating placeholders", () => {
    const suggestions = buildLocalBulletSuggestions({
      role: "Frontend Engineer",
      rawText: "Membuat halaman checkout dan memangkas loading 38%",
    });

    expect(suggestions.length).toBe(2);
    expect(suggestions[0]).toContain("38%");
  });

  it("generates locale-aware English ATS suggestions and honors concise_one_line mode", () => {
    const english = buildLocalBulletSuggestions({
      role: "Frontend Engineer",
      rawText: "Responsible for maintaining checkout pages and improving web performance",
      targetKeywords: ["Next.js", "TypeScript"],
      cvLocale: "en",
      mode: "concise_one_line",
    });

    expect(english).toHaveLength(2);
    expect(english[0]).toMatch(/^(Led|Engineered|Streamlined|Optimized)/);
    expect(english[0]!.length).toBeLessThanOrEqual(115);
    expect(english[1]!.length).toBeLessThanOrEqual(115);
    expect(english.join(" ")).not.toMatch(/sebagai|dengan memanfaatkan/i);
  });
});
