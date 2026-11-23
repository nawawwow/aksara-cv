import { describe, expect, it } from "vitest";
import { A4_PAGE_GAP_PX, A4_PAGE_HEIGHT_PX, getStackedA4Height } from "./use-a4-pagination";

describe("getStackedA4Height", () => {
  it("computes exact stacked multi-page A4 heights with warm-desk gaps", () => {
    expect(getStackedA4Height(0)).toBe(A4_PAGE_HEIGHT_PX);
    expect(getStackedA4Height(1)).toBe(A4_PAGE_HEIGHT_PX);
    expect(getStackedA4Height(2)).toBe(A4_PAGE_HEIGHT_PX * 2 + A4_PAGE_GAP_PX);
    expect(getStackedA4Height(3)).toBe(A4_PAGE_HEIGHT_PX * 3 + A4_PAGE_GAP_PX * 2);
  });
});
