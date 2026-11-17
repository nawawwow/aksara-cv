# 0002. ATS-Parseable Export via @media print PDF and Server-Side docx Builder

Date: 2026-11-17
Status: Accepted
Deciders: Engineering & Product Lead

## Context
Existing free/freemium CV tools often export PDFs by rasterizing DOM nodes via `html2canvas` into images, which breaks ATS parsers because no selectable text stream exists. Meanwhile, running headless Chromium (`Puppeteer`/`Playwright`) in serverless production adds heavy memory overhead and cold-start latency.

## Decision
We will implement dual watermark-free exports:
1. **PDF Export:** Render the live A4 preview DOM as semantic HTML headings/lists and invoke browser-native `window.print()` styled with strict `@media print` and `@page { size: A4 }` CSS rules, producing genuine vector text PDFs identical to the preview.
2. **DOCX Export:** Implement `POST /api/export/docx` using the `docx` npm library (`src/lib/docx-builder.ts`) to stream a clean, single-column OOXML `.docx` document without floating text boxes or layout tables.

## Alternatives Considered
1. **`html2canvas` + `jsPDF`:**
   - Pros: Pixel-identical client download.
   - Cons: Produces image-only PDFs that completely fail ATS text extraction.
   - Reason for Rejection: Directly violates core product value proposition.
2. **`@react-pdf/renderer`:**
   - Pros: One-click client `.pdf` download with selectable text.
   - Cons: Requires maintaining duplicate React-PDF template components separate from HTML preview templates, increasing drift risk.
   - Reason for Rejection: Higher maintenance cost for 2+ templates; can be revisited later if browser print UX proves limiting.
3. **Server-Side Playwright/Puppeteer PDF:**
   - Pros: One-click `.pdf` download from HTML.
   - Cons: Requires ~300MB+ Chromium binary and high server RAM per request.
   - Reason for Rejection: Over-engineered for free, zero-paywall hosting economics.

## Consequences
### Positive
- 100% ATS-parseable vector PDF text and clean single-column `.docx` output.
- Zero server cost for PDF generation; WYSIWYG parity between preview and print.

### Negative
- Browser print dialog requires the user to choose "Save as PDF" (mitigated with a concise one-line Indonesian helper hint before invoking print).

### Neutral
- All preview templates must enforce semantic HTML (`h1`, `h2`, `ul`, `li`) and explicit `break-inside: avoid` rules on individual experience entries.

## Compliance & Invariants
- E2E tests MUST verify print styles hide editor controls (`.print:hidden`) and preserve selectable text nodes.
- Integration tests MUST verify `POST /api/export/docx` generates a valid ZIP/OOXML signature (`PK`) parseable back into plain text.
