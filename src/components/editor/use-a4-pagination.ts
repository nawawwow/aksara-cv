"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";

/** Physical A4 dimensions at 96 CSS DPI matching `@page { size: A4 portrait; margin: 14mm 15mm; }`. */
export const A4_PAGE_WIDTH_PX = 794;
export const A4_PAGE_HEIGHT_PX = 1123;
export const A4_PAGE_MARGIN_Y_PX = 53;
export const A4_PAGE_GAP_PX = 28;
export const A4_PAGE_STRIDE_PX = A4_PAGE_HEIGHT_PX + A4_PAGE_GAP_PX;
/** Usable vertical content area per A4 sheet (`1123 - 2 * 53 = 1017px`). */
export const A4_USABLE_HEIGHT_PX = A4_PAGE_HEIGHT_PX - A4_PAGE_MARGIN_Y_PX * 2;
/** Approximate vertical height of one Pure Harvard body line (`11.5px * 1.45 ≈ 16.7px`). */
export const A4_ESTIMATED_LINE_HEIGHT_PX = 17;

export interface A4PageBudget {
  pageCount: number;
  /** Remaining usable vertical space on the last A4 page in unscaled CSS pixels. */
  remainingHeightPx: number;
  /** Approximate number of body text lines still fitting on the last A4 page. */
  approxLinesRemaining: number;
  /** Percentage of the last A4 page currently occupied (0–100). */
  fillPercent: number;
}

interface PaginationResult extends A4PageBudget {
  containerMinHeight: number;
}

/**
 * Pure helper computing remaining page headroom on the last A4 page from layout coordinates.
 */
export function computeA4PageBudget(
  lastBlockBottomPx: number,
  lastPageIndex: number
): A4PageBudget {
  const safePageIndex = Math.max(0, lastPageIndex);
  const pageCount = safePageIndex + 1;
  const pageTop = safePageIndex * A4_PAGE_STRIDE_PX + A4_PAGE_MARGIN_Y_PX;
  const pageBottom = safePageIndex * A4_PAGE_STRIDE_PX + A4_PAGE_HEIGHT_PX - A4_PAGE_MARGIN_Y_PX;
  const remainingHeightPx = Math.max(
    0,
    Math.min(A4_USABLE_HEIGHT_PX, Math.round(pageBottom - lastBlockBottomPx))
  );
  const usedHeightPx = Math.max(
    0,
    Math.min(A4_USABLE_HEIGHT_PX, Math.round(lastBlockBottomPx - pageTop))
  );
  const approxLinesRemaining = Math.floor(remainingHeightPx / A4_ESTIMATED_LINE_HEIGHT_PX);
  const fillPercent = Math.round((usedHeightPx / A4_USABLE_HEIGHT_PX) * 100);
  return {
    pageCount,
    remainingHeightPx,
    approxLinesRemaining,
    fillPercent,
  };
}

/**
 * Formats an honest Indonesian page-budget tooltip describing current A4 fill and headroom.
 */
export function formatPageBudgetTitle(budget: A4PageBudget): string {
  const { pageCount, approxLinesRemaining, fillPercent } = budget;
  if (approxLinesRemaining <= 0) {
    return `${pageCount} Hal. A4 · halaman terakhir penuh (${fillPercent}%), baris baru akan berpindah ke halaman ${pageCount + 1}`;
  }
  return `${pageCount} Hal. A4 · halaman ${pageCount} terisi ${fillPercent}% · sisa ~${approxLinesRemaining} baris sebelum halaman ${pageCount + 1}`;
}

/**
 * Pure helper computing Google Docs-style page count and stacked container height.
 */
export function getStackedA4Height(pageCount: number): number {
  const safeCount = Math.max(1, pageCount);
  return safeCount * A4_PAGE_HEIGHT_PX + (safeCount - 1) * A4_PAGE_GAP_PX;
}

function getPushProp(el: HTMLElement): "paddingTop" | "marginTop" {
  // List items keep native `display: list-item` bullets; paddingTop avoids vertical margin collapse
  // and shifts both the bullet marker and text together onto the next page.
  return el.tagName === "LI" ? "paddingTop" : "marginTop";
}

function clearBlockPush(el: HTMLElement): void {
  if (!el.dataset.a4Push) return;
  const prop = getPushProp(el);
  el.style[prop] = "";
  delete el.dataset.a4Push;
}

function applyBlockPush(el: HTMLElement, deltaPx: number): void {
  if (deltaPx <= 0) return;
  const prop = getPushProp(el);
  const baseVal = parseFloat(window.getComputedStyle(el)[prop]) || 0;
  el.style[prop] = `${Math.round(baseVal + deltaPx)}px`;
  el.dataset.a4Push = String(Math.round(deltaPx));
}

function readNaturalSignature(flowEl: HTMLElement, blocks: HTMLElement[]): string {
  const parts: string[] = [String(Math.round(flowEl.offsetWidth))];
  for (const block of blocks) {
    const push = Number(block.dataset.a4Push ?? "0");
    const naturalH =
      getPushProp(block) === "paddingTop"
        ? Math.max(0, Math.round(block.offsetHeight - push))
        : Math.round(block.offsetHeight);
    parts.push(String(naturalH));
  }
  return parts.join("|");
}

/**
 * Dynamically paginates `[data-cv-block]` elements across physical fixed 794x1123px A4 sheets
 * without unmounting React inputs (preserving cursor focus while typing).
 * Normalizes `getBoundingClientRect()` by the active CSS transform scale so pagination stays
 * 100% invariant across mobile Fit-to-Width and manual zoom levels.
 */
const DEFAULT_PAGE_BUDGET: A4PageBudget = {
  pageCount: 1,
  remainingHeightPx: A4_USABLE_HEIGHT_PX,
  approxLinesRemaining: Math.floor(A4_USABLE_HEIGHT_PX / A4_ESTIMATED_LINE_HEIGHT_PX),
  fillPercent: 0,
};

export function useA4Pagination(
  flowRef: RefObject<HTMLElement | null>,
  depsKey: string,
  onPageCountChange?: (pageCount: number) => void,
  onPageBudgetChange?: (budget: A4PageBudget) => void
): PaginationResult {
  const [budget, setBudget] = useState<A4PageBudget>(DEFAULT_PAGE_BUDGET);
  const lastSigRef = useRef("");
  const lastBudgetRef = useRef<A4PageBudget>(DEFAULT_PAGE_BUDGET);
  const onPageCountChangeRef = useRef(onPageCountChange);
  const onPageBudgetChangeRef = useRef(onPageBudgetChange);

  useLayoutEffect(() => {
    onPageCountChangeRef.current = onPageCountChange;
    onPageBudgetChangeRef.current = onPageBudgetChange;
  });

  useLayoutEffect(() => {
    const flowEl = flowRef.current;
    if (!flowEl || typeof window === "undefined") return;

    let syncRafId: number | null = null;

    const recalculate = (force = false) => {
      const blocks = Array.from(flowEl.querySelectorAll<HTMLElement>("[data-cv-block='true']"));
      if (blocks.length === 0) return;

      // Skip measurement in non-layout environments such as JSDOM
      const flowRect = flowEl.getBoundingClientRect();
      const unscaledWidth = flowEl.offsetWidth;
      if (unscaledWidth === 0 || flowRect.width === 0) return;

      const sig = readNaturalSignature(flowEl, blocks);
      if (!force && sig === lastSigRef.current) return;

      // Active CSS transform scale (e.g. 0.45 on 390px Fit, 1.0 on desktop, 1.5 zoomed in)
      const scale = flowRect.width / unscaledWidth;

      // 1. Reset any previously applied page-break pushes
      for (const block of blocks) {
        clearBlockPush(block);
      }

      const flowTop = flowEl.getBoundingClientRect().top;
      const toLayoutY = (viewportY: number) => (viewportY - flowTop) / scale;
      let currentPage = 0;

      const contentTop = (page: number) => page * A4_PAGE_STRIDE_PX + A4_PAGE_MARGIN_Y_PX;
      const usableBottom = (page: number) =>
        page * A4_PAGE_STRIDE_PX + A4_PAGE_HEIGHT_PX - A4_PAGE_MARGIN_Y_PX;

      // 2. Walk every block in document order and push overflowing blocks across the A4 gap
      for (let i = 0; i < blocks.length; i += 1) {
        const block = blocks[i]!;
        let rect = block.getBoundingClientRect();
        let blockTop = toLayoutY(rect.top);
        let blockBottom = toLayoutY(rect.bottom);

        // Keep section headings & entry headers glued to their immediate follower block
        let effectiveBottom = blockBottom;
        if (block.dataset.keepWithNext === "true") {
          let k = i;
          while (k < blocks.length - 1 && blocks[k]!.dataset.keepWithNext === "true") {
            k += 1;
          }
          if (k > i) {
            const followerRect = blocks[k]!.getBoundingClientRect();
            effectiveBottom = Math.max(blockBottom, toLayoutY(followerRect.bottom));
          }
        }

        // Advance page if this block (or heading + follower) crosses the current A4 bottom margin
        if (effectiveBottom > usableBottom(currentPage) && blockTop > contentTop(currentPage) + 4) {
          let targetPage = currentPage + 1;
          while (blockTop > usableBottom(targetPage)) {
            targetPage += 1;
          }
          const delta = Math.ceil(contentTop(targetPage) - blockTop);
          applyBlockPush(block, delta);
          currentPage = targetPage;

          rect = block.getBoundingClientRect();
          blockTop = toLayoutY(rect.top);
          blockBottom = toLayoutY(rect.bottom);
        }

        // If a single tall block itself spans past the page bottom, advance currentPage accordingly
        if (blockBottom > usableBottom(currentPage)) {
          const spannedPage = Math.floor(
            Math.max(0, blockBottom - A4_PAGE_MARGIN_Y_PX - 1) / A4_PAGE_STRIDE_PX
          );
          if (spannedPage > currentPage) {
            currentPage = spannedPage;
          }
        }
      }

      const lastBlock = blocks[blocks.length - 1]!;
      const lastBlockBottom = toLayoutY(lastBlock.getBoundingClientRect().bottom);
      const nextBudget = computeA4PageBudget(lastBlockBottom, currentPage);
      lastSigRef.current = readNaturalSignature(flowEl, blocks);

      const prev = lastBudgetRef.current;
      const changed =
        nextBudget.pageCount !== prev.pageCount ||
        nextBudget.approxLinesRemaining !== prev.approxLinesRemaining ||
        nextBudget.fillPercent !== prev.fillPercent;

      if (changed) {
        if (syncRafId !== null) window.cancelAnimationFrame(syncRafId);
        syncRafId = window.requestAnimationFrame(() => {
          syncRafId = null;
          const prevPageCount = lastBudgetRef.current.pageCount;
          lastBudgetRef.current = nextBudget;
          setBudget(nextBudget);
          if (nextBudget.pageCount !== prevPageCount) {
            onPageCountChangeRef.current?.(nextBudget.pageCount);
          }
          onPageBudgetChangeRef.current?.(nextBudget);
        });
      }
    };

    recalculate(true);

    let rafId: number | null = null;
    const scheduleRecalc = (force = false) => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        recalculate(force);
      });
    };

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => scheduleRecalc(false))
        : null;
    observer?.observe(flowEl);

    // Re-measure once web fonts (Source Serif 4) finish loading
    let cancelled = false;
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) scheduleRecalc(true);
      });
    }

    return () => {
      cancelled = true;
      if (syncRafId !== null) window.cancelAnimationFrame(syncRafId);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [flowRef, depsKey]);

  return {
    ...budget,
    containerMinHeight: getStackedA4Height(budget.pageCount),
  };
}
