"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";

/** Physical A4 dimensions at 96 CSS DPI matching `@page { size: A4 portrait; margin: 14mm 15mm; }`. */
export const A4_PAGE_WIDTH_PX = 794;
export const A4_PAGE_HEIGHT_PX = 1123;
export const A4_PAGE_MARGIN_Y_PX = 53;
export const A4_PAGE_GAP_PX = 28;
export const A4_PAGE_STRIDE_PX = A4_PAGE_HEIGHT_PX + A4_PAGE_GAP_PX;

interface PaginationResult {
  pageCount: number;
  containerMinHeight: number;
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
  const parts: string[] = [String(Math.round(flowEl.clientWidth))];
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
 * Dynamically paginates `[data-cv-block]` elements across physical Google Docs-style A4 sheets
 * without unmounting React inputs (preserving cursor focus while typing).
 */
export function useA4Pagination(
  flowRef: RefObject<HTMLElement | null>,
  depsKey: string,
  onPageCountChange?: (pageCount: number) => void
): PaginationResult {
  const [pageCount, setPageCount] = useState(1);
  const lastSigRef = useRef("");
  const lastPageCountRef = useRef(1);
  const onPageCountChangeRef = useRef(onPageCountChange);

  useLayoutEffect(() => {
    onPageCountChangeRef.current = onPageCountChange;
  });

  useLayoutEffect(() => {
    const flowEl = flowRef.current;
    if (!flowEl || typeof window === "undefined") return;

    let syncRafId: number | null = null;

    const recalculate = (force = false) => {
      const blocks = Array.from(flowEl.querySelectorAll<HTMLElement>("[data-cv-block='true']"));
      if (blocks.length === 0) return;

      // Skip measurement in non-layout environments (JSDOM) or narrow mobile viewports (< 640px)
      const flowRect = flowEl.getBoundingClientRect();
      if (flowRect.width === 0 && flowRect.height === 0) return;

      if (flowRect.width < 640) {
        for (const block of blocks) {
          clearBlockPush(block);
        }
        lastSigRef.current = "";
        if (lastPageCountRef.current !== 1) {
          if (syncRafId !== null) window.cancelAnimationFrame(syncRafId);
          syncRafId = window.requestAnimationFrame(() => {
            syncRafId = null;
            lastPageCountRef.current = 1;
            setPageCount(1);
            onPageCountChangeRef.current?.(1);
          });
        }
        return;
      }

      const sig = readNaturalSignature(flowEl, blocks);
      if (!force && sig === lastSigRef.current) return;

      // 1. Reset any previously applied page-break pushes
      for (const block of blocks) {
        clearBlockPush(block);
      }

      const flowTop = flowEl.getBoundingClientRect().top;
      let currentPage = 0;

      const contentTop = (page: number) => page * A4_PAGE_STRIDE_PX + A4_PAGE_MARGIN_Y_PX;
      const usableBottom = (page: number) =>
        page * A4_PAGE_STRIDE_PX + A4_PAGE_HEIGHT_PX - A4_PAGE_MARGIN_Y_PX;

      // 2. Walk every block in document order and push overflowing blocks across the A4 gap
      for (let i = 0; i < blocks.length; i += 1) {
        const block = blocks[i]!;
        let rect = block.getBoundingClientRect();
        let blockTop = rect.top - flowTop;
        let blockBottom = rect.bottom - flowTop;

        // Keep section headings & entry headers glued to their immediate follower block
        let effectiveBottom = blockBottom;
        if (block.dataset.keepWithNext === "true") {
          let k = i;
          while (k < blocks.length - 1 && blocks[k]!.dataset.keepWithNext === "true") {
            k += 1;
          }
          if (k > i) {
            const followerRect = blocks[k]!.getBoundingClientRect();
            effectiveBottom = Math.max(blockBottom, followerRect.bottom - flowTop);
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
          blockTop = rect.top - flowTop;
          blockBottom = rect.bottom - flowTop;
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

      const nextPageCount = Math.max(1, currentPage + 1);
      lastSigRef.current = readNaturalSignature(flowEl, blocks);

      if (nextPageCount !== lastPageCountRef.current) {
        if (syncRafId !== null) window.cancelAnimationFrame(syncRafId);
        syncRafId = window.requestAnimationFrame(() => {
          syncRafId = null;
          lastPageCountRef.current = nextPageCount;
          setPageCount(nextPageCount);
          onPageCountChangeRef.current?.(nextPageCount);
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

    const onResize = () => scheduleRecalc(true);
    window.addEventListener("resize", onResize);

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
      window.removeEventListener("resize", onResize);
    };
  }, [flowRef, depsKey]);

  return {
    pageCount,
    containerMinHeight: getStackedA4Height(pageCount),
  };
}
