"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import { A4_PAGE_WIDTH_PX } from "./use-a4-pagination";

export type ZoomMode = "fit" | "manual";

export const ZOOM_PRESETS = [0.5, 0.75, 1, 1.25, 1.5] as const;
export const MIN_ZOOM = 0.35;
export const MAX_ZOOM = 1.75;

/**
 * Computes the fit-to-width zoom factor for a fixed 794px A4 canvas.
 * Caps at 1.0 (100%) on wide desktop screens and scales down cleanly on narrow/mobile viewports.
 */
export function computeFitZoom(availableWidthPx: number, paddingPx = 32): number {
  if (!Number.isFinite(availableWidthPx) || availableWidthPx <= 0) return 1;
  const usable = Math.max(200, availableWidthPx - paddingPx);
  const raw = usable / A4_PAGE_WIDTH_PX;
  return Math.min(1, Math.max(MIN_ZOOM, Math.floor(raw * 100) / 100));
}

export function stepZoomIn(current: number): number {
  const nextPreset = ZOOM_PRESETS.find((preset) => preset > current + 0.04);
  if (nextPreset !== undefined) return nextPreset;
  return Math.min(MAX_ZOOM, Math.round((current + 0.15) * 100) / 100);
}

export function stepZoomOut(current: number): number {
  for (let i = ZOOM_PRESETS.length - 1; i >= 0; i -= 1) {
    if (ZOOM_PRESETS[i]! < current - 0.04) {
      return ZOOM_PRESETS[i]!;
    }
  }
  return Math.max(MIN_ZOOM, Math.round((current - 0.1) * 100) / 100);
}

export interface CanvasZoomState {
  mode: ZoomMode;
  fitZoom: number;
  effectiveZoom: number;
  zoomPercent: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  setManualZoom: (zoom: number) => void;
  setFitMode: () => void;
}

/**
 * Tracks container width to compute responsive Fit-to-Width zoom for a fixed 794px A4 canvas,
 * while supporting manual zoom levels and Ctrl/Cmd +/-/0 keyboard shortcuts.
 */
export function useCanvasZoom(
  stageRef: RefObject<HTMLElement | null>,
  options: { paddingPx?: number; enableShortcuts?: boolean; ignoreWhenDialogOpen?: boolean } = {}
): CanvasZoomState {
  const { paddingPx = 32, enableShortcuts = false, ignoreWhenDialogOpen = false } = options;
  const [mode, setMode] = useState<ZoomMode>("fit");
  const [fitZoom, setFitZoom] = useState(1);
  const [manualZoom, setManualZoomState] = useState(1);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof window === "undefined") return;

    const measure = () => {
      const next = computeFitZoom(el.clientWidth, paddingPx);
      setFitZoom((prev) => (Math.abs(prev - next) < 0.005 ? prev : next));
    };

    const rafId = window.requestAnimationFrame(measure);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(el);
    window.addEventListener("resize", measure);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [stageRef, paddingPx]);

  const effectiveZoom = mode === "fit" ? fitZoom : manualZoom;
  const zoomPercent = Math.round(effectiveZoom * 100);

  const setManualZoom = useCallback((next: number) => {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(next * 100) / 100));
    setMode("manual");
    setManualZoomState(clamped);
  }, []);

  const setFitMode = useCallback(() => {
    setMode("fit");
  }, []);

  const zoomIn = useCallback(() => {
    setManualZoom(stepZoomIn(effectiveZoom));
  }, [effectiveZoom, setManualZoom]);

  const zoomOut = useCallback(() => {
    setManualZoom(stepZoomOut(effectiveZoom));
  }, [effectiveZoom, setManualZoom]);

  useEffect(() => {
    if (!enableShortcuts || typeof window === "undefined") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      if (ignoreWhenDialogOpen && document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        return;
      }
      if (event.key === "=" || event.key === "+") {
        event.preventDefault();
        zoomIn();
      } else if (event.key === "-") {
        event.preventDefault();
        zoomOut();
      } else if (event.key === "0") {
        event.preventDefault();
        setFitMode();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enableShortcuts, ignoreWhenDialogOpen, zoomIn, zoomOut, setFitMode]);

  return {
    mode,
    fitZoom,
    effectiveZoom,
    zoomPercent,
    canZoomIn: effectiveZoom < MAX_ZOOM - 0.01,
    canZoomOut: effectiveZoom > MIN_ZOOM + 0.01,
    zoomIn,
    zoomOut,
    setManualZoom,
    setFitMode,
  };
}
