import { describe, expect, it } from "vitest";
import { computeFitZoom, MAX_ZOOM, MIN_ZOOM, stepZoomIn, stepZoomOut } from "./use-canvas-zoom";

describe("use-canvas-zoom math helpers", () => {
  it("caps fit zoom at 100% on wide desktop screens and scales down cleanly on mobile", () => {
    expect(computeFitZoom(1440, 32)).toBe(1);
    expect(computeFitZoom(860, 32)).toBe(1);

    // 390px phone with 32px horizontal padding -> 358 / 794 ≈ 0.45
    expect(computeFitZoom(390, 32)).toBe(0.45);
    expect(computeFitZoom(600, 32)).toBe(0.72);
    expect(computeFitZoom(100, 32)).toBe(MIN_ZOOM);
  });

  it("steps zoom in and out cleanly across presets within bounds", () => {
    expect(stepZoomIn(0.45)).toBe(0.5);
    expect(stepZoomIn(0.5)).toBe(0.75);
    expect(stepZoomIn(1)).toBe(1.25);
    expect(stepZoomIn(1.5)).toBe(1.65);
    expect(stepZoomIn(MAX_ZOOM)).toBe(MAX_ZOOM);

    expect(stepZoomOut(1.5)).toBe(1.25);
    expect(stepZoomOut(1)).toBe(0.75);
    expect(stepZoomOut(0.5)).toBe(0.4);
    expect(stepZoomOut(MIN_ZOOM)).toBe(MIN_ZOOM);
  });
});
