"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Maximize2, Minus, Plus } from "lucide-react";
import { ZOOM_PRESETS, type ZoomMode } from "./use-canvas-zoom";

export interface ZoomControlsProps {
  mode: ZoomMode;
  fitZoom: number;
  zoomPercent: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  positionClass?: string;
  testId?: string;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onSelectPreset: (zoom: number) => void;
  onSelectFit: () => void;
}

/**
 * Canva/Figma-style floating bottom-right zoom pill for the actual-fit A4 canvas.
 */
export function ZoomControls({
  mode,
  fitZoom,
  zoomPercent,
  canZoomIn,
  canZoomOut,
  positionClass = "fixed right-4 bottom-4 z-30",
  testId = "zoom-percent-button",
  onZoomIn,
  onZoomOut,
  onSelectPreset,
  onSelectFit,
}: ZoomControlsProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey, true);
    };
  }, [menuOpen]);

  const fitPercent = Math.round(fitZoom * 100);

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label="Kontrol zoom lembar A4"
      className={`no-print ${positionClass} flex items-center gap-0.5 rounded-full border border-outline bg-surface/95 p-1 shadow-lg backdrop-blur-xs`}
    >
      <button
        type="button"
        onClick={onZoomOut}
        disabled={!canZoomOut}
        aria-label="Perkecil zoom"
        title="Perkecil (Ctrl -)"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-primary transition-colors hover:bg-neutral disabled:opacity-35"
      >
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      <div className="relative">
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-label={`Tingkat zoom saat ini ${zoomPercent}%`}
          onClick={() => setMenuOpen((prev) => !prev)}
          data-testid={testId}
          className="tabular-metric inline-flex h-8 min-w-[56px] items-center justify-center rounded-full px-2 font-mono text-[12px] font-semibold text-primary transition-colors hover:bg-neutral"
        >
          {zoomPercent}%
        </button>

        {menuOpen ? (
          <div
            role="menu"
            aria-label="Pilih tingkat zoom"
            className="absolute right-0 bottom-full z-40 mb-2 w-44 rounded-md border border-outline bg-surface p-1.5 shadow-xl"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onSelectFit();
                setMenuOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 text-left text-[12.5px] ${
                mode === "fit"
                  ? "bg-surface-subtle font-semibold text-primary"
                  : "text-secondary hover:bg-neutral hover:text-primary"
              }`}
            >
              <span>Pas Layar ({fitPercent}%)</span>
              {mode === "fit" ? (
                <Check className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
              ) : null}
            </button>

            <div className="my-1 border-t border-outline" />

            {ZOOM_PRESETS.map((preset) => {
              const pct = Math.round(preset * 100);
              const isSelected = mode === "manual" && zoomPercent === pct;
              return (
                <button
                  key={pct}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSelectPreset(preset);
                    setMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 text-left font-mono text-[12.5px] ${
                    isSelected
                      ? "bg-surface-subtle font-semibold text-primary"
                      : "text-secondary hover:bg-neutral hover:text-primary"
                  }`}
                >
                  <span>{pct}%</span>
                  {isSelected ? (
                    <Check className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onZoomIn}
        disabled={!canZoomIn}
        aria-label="Perbesar zoom"
        title="Perbesar (Ctrl +)"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-primary transition-colors hover:bg-neutral disabled:opacity-35"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      <span className="mx-0.5 h-4 w-px bg-outline" aria-hidden="true" />

      <button
        type="button"
        onClick={onSelectFit}
        aria-pressed={mode === "fit"}
        aria-label="Pas Layar"
        title="Pas Layar (Ctrl 0)"
        className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-semibold transition-colors ${
          mode === "fit"
            ? "bg-tertiary/12 text-tertiary"
            : "text-secondary hover:bg-neutral hover:text-primary"
        }`}
      >
        <Maximize2 className="h-3 w-3" aria-hidden="true" />
        <span className="hidden sm:inline">Pas Layar</span>
      </button>
    </div>
  );
}
