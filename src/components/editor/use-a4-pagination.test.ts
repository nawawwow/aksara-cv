import { describe, expect, it } from "vitest";
import {
  A4_PAGE_GAP_PX,
  A4_PAGE_HEIGHT_PX,
  A4_PAGE_MARGIN_Y_PX,
  A4_USABLE_HEIGHT_PX,
  computeA4PageBudget,
  formatPageBudgetTitle,
  getStackedA4Height,
} from "./use-a4-pagination";

describe("getStackedA4Height", () => {
  it("computes exact stacked multi-page A4 heights with warm-desk gaps", () => {
    expect(getStackedA4Height(0)).toBe(A4_PAGE_HEIGHT_PX);
    expect(getStackedA4Height(1)).toBe(A4_PAGE_HEIGHT_PX);
    expect(getStackedA4Height(2)).toBe(A4_PAGE_HEIGHT_PX * 2 + A4_PAGE_GAP_PX);
    expect(getStackedA4Height(3)).toBe(A4_PAGE_HEIGHT_PX * 3 + A4_PAGE_GAP_PX * 2);
  });
});

describe("computeA4PageBudget & formatPageBudgetTitle", () => {
  it("calculates remaining height, approximate lines remaining, and fill percent on page 1", () => {
    const halfwayBottom = A4_PAGE_MARGIN_Y_PX + Math.round(A4_USABLE_HEIGHT_PX * 0.5);
    const budget = computeA4PageBudget(halfwayBottom, 0);

    expect(budget.pageCount).toBe(1);
    expect(budget.fillPercent).toBe(50);
    expect(budget.remainingHeightPx).toBeGreaterThan(450);
    expect(budget.approxLinesRemaining).toBeGreaterThanOrEqual(25);
    expect(formatPageBudgetTitle(budget)).toContain("1 Hal. A4");
    expect(formatPageBudgetTitle(budget)).toContain("sisa ~");
  });

  it("signals tight headroom accurately when approaching bottom of page 1", () => {
    const nearBottom = A4_PAGE_HEIGHT_PX - A4_PAGE_MARGIN_Y_PX - 36;
    const budget = computeA4PageBudget(nearBottom, 0);

    expect(budget.pageCount).toBe(1);
    expect(budget.remainingHeightPx).toBe(36);
    expect(budget.approxLinesRemaining).toBe(2);
    expect(budget.fillPercent).toBeGreaterThanOrEqual(95);
    expect(formatPageBudgetTitle(budget)).toContain("sisa ~2 baris");
  });
});
