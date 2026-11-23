# 0005. Google Docs-Style Inline Pure Harvard Studio, Actual-Fit A4 Canvas & Opt-In AI Hold

Date: 2026-11-23
Status: Accepted
Deciders: Engineering & Product Lead

## Context

Early iterations of AksaraCV shipped a multi-page marketing flow (`/`, `/buat-cv`, `/template-ats`, `/cek-ats`) and a split-pane form-plus-preview editor supporting multiple templates (`harvard` and `modern-ats` with profile photos). Live usability testing across desktop and mobile devices exposed four recurring friction points:

1. Users had to navigate across multiple routes before typing a single word of their CV.
2. Responsive reflow of the CV sheet on mobile screens distorted line breaks and page boundaries, breaking WYSIWYG confidence in how the exported A4 PDF would look.
3. Permanent workspace banners and two-tier mobile headers consumed vertical screen estate, crowding the editing canvas on phones.
4. Default-enabled AI rewriting added external API latency and failure surface when server keys were unavailable or misconfigured.

## Decision

We will consolidate AksaraCV around a single, distraction-free **Google Docs-style Pure Harvard A4 Inline Studio** at `/` with the following architectural invariants:

1. **Direct Inline Entry (`/`):** Render `CvEditorWorkspace` directly at `/`, redirecting legacy routes (`/buat-cv`, `/template-ats`, `/cek-ats`) to `/` via permanent server redirects. Standardize exclusively on the single-column, photo-free **Pure Harvard** format (`Source Serif 4`, `0px` corners, zero HTML `<table>` layouts).
2. **Fixed `794×1123px` Actual-Fit Multi-Page A4 Canvas & Zoom Engine:** Lock both the inline editor sheet (`#aksara-a4-editor-sheet`) and read-only sample previews to true 96 DPI A4 geometry. Use zoom-invariant DOM pagination (`useA4Pagination`), `Math.floor`-bounded Fit-to-Width scaling (`useCanvasZoom`), floating zero-height entry controls with inverse-scale compensation below `75%` zoom, and a Canva/Figma-style floating `ZoomControls` pill (`Ctrl +/-/0`).
3. **Compact Mobile Chrome & Distraction-Free Overlays:** Use a `56px` single-row mobile top bar (`44px` tap targets) paired with a slide-over `MobileNavDrawer`, a read-only `SamplePreviewModal` with mobile dropdown switcher and independent modal zoom, a right slide-over `AtsDrawer`, a shared focus-trap/scroll-lock hook (`useDialogA11y`), `ConfirmDialog` for irreversible document resets/deletions, and a floating bottom-center `ErrorToast` with zero permanent banners.
4. **Opt-In AI Co-Writer Hold:** Gate AI Co-Writer UI triggers and `POST /api/ai/rewrite` behind explicit opt-in (`NEXT_PUBLIC_ENABLE_AI=true`), defaulting to disabled (`false`) for `v1.0.0` while retaining hardened Gemini (`gemini-2.5-flash`), session-only BYOK (explicit submit, zero keystroke fetch storms), and local fallback support.

## Alternatives Considered

1. **Maintain Split-Pane Editor + Separate Marketing Pages:**
   - Pros: Familiar form-input workflow on desktop.
   - Cons: Forces mobile users to toggle constantly between Edit and Preview tabs, introduces visual drift between input forms and printed pages, and duplicates chrome across routes.
   - Reason for Rejection: Inferior WYSIWYG clarity and slower time-to-first-edit.
2. **Responsive Fluid CV Sheet on Mobile:**
   - Pros: Larger text on mobile without manual zoom.
   - Cons: Breaks real A4 line wrapping and makes live 1-page vs. 2-page length judgment impossible on phones.
   - Reason for Rejection: Directly violates actual-fit PDF fidelity.

## Consequences

### Positive

- Instant zero-friction onboarding: users type directly on a print-accurate Pure Harvard A4 page on first load.
- Guaranteed 1:1 visual parity between live editing, `@media print` PDF output (`#aksara-a4-print-sheet`), and Pure Harvard OOXML `.docx` downloads.
- Full WCAG 2.2 Level AA accessibility across modals, placeholders (`#6b7280`), and touch targets (`44px` mobile header, `>= 24px` floating controls).
- Zero external API dependency or surprise failure modes in the default `v1.0.0` experience.

### Negative

- Legacy multi-template (`modern-ats`) and profile-photo features are retired in favor of Pure Harvard ATS purity (existing stored drafts are migrated automatically via `normalizeLegacyCvInput`).
- Mobile users editing fine details at `41%–45%` Fit-to-Width may still prefer zooming to `75%–100%` using the floating zoom pill.

### Neutral

- Local LAN and loopback dev testing require `localhost`, `127.0.0.1`, and active IPv4 addresses to be registered in Next.js 16 `allowedDevOrigins` (`next.config.ts`).

## Compliance & Invariants

- `#aksara-a4-editor-sheet` MUST maintain `794px` width, `0px` border radius, and `0` `<table>` elements.
- `computeFitZoom` MUST use `Math.floor` rounding so Fit-to-Width never introduces 1px horizontal scrollbars.
- Every modal and drawer MUST enforce focus trapping, focus restoration, and body scroll lock via `useDialogA11y`.
- `NEXT_PUBLIC_ENABLE_AI` MUST remain opt-in (`=== "true"`) until AI rewriting is explicitly promoted out of hold.
