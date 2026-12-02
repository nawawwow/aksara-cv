---
version: "1.0.0"
name: "AksaraCV"
description: "A Google Docs-style Pure Harvard ATS CV studio modeled on archival cotton paper, crisp charcoal ink, physical 794x1123px A4 sheets, and honest emerald verification signals."
colors:
  primary: "#111827"
  on-primary: "#FFFFFF"
  secondary: "#4B5563"
  on-secondary: "#FFFFFF"
  tertiary: "#0D6E4F"
  emerald-on-dark: "#24B47E"
  on-tertiary: "#FFFFFF"
  neutral: "#FAF9F6"
  surface: "#FFFFFF"
  on-surface: "#111827"
  surface-subtle: "#F3F1EC"
  outline: "#E5E7EB"
  placeholder: "#6B7280"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  error: "#B91C1C"
  on-error: "#FFFFFF"
typography:
  cv-sheet:
    fontFamily: "Source Serif 4"
    fontSize: "11.5px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  h1:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  h2:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.02em"
  mono-metric:
    fontFamily: "JetBrains Mono"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.04em"
rounded:
  none: "0px"
  sm: "4px"
  md: "8px"
  lg: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: "{spacing.md}"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: "{spacing.md}"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: "{spacing.md}"
    height: "44px"
  card-dossier:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "{spacing.lg}"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    padding: "{spacing.md}"
    height: "44px"
  badge-ats-pass:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.mono-metric}"
    rounded: "{rounded.full}"
    padding: "{spacing.xs}"
  badge-ats-warn:
    backgroundColor: "{colors.warning}"
    textColor: "{colors.on-warning}"
    typography: "{typography.mono-metric}"
    rounded: "{rounded.full}"
    padding: "{spacing.xs}"
  toast-error:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
---

# AksaraCV Design System

## Overview

AksaraCV evokes the tactile calm of a **Google Docs-inspired Harvard Career Office broadsheet studio**: physical white A4 sheets (`#FFFFFF`, `794×1123px`, sharp `0px` corners) resting on a warm archival stone desk (`#F3F1EC`), surrounded by quiet studio chrome (`#FAF9F6`), deep charcoal press ink (`#111827`), and a single Emerald verification stamp (`#0D6E4F`).

Designed for Indonesian and international job seekers editing ATS-compliant CVs directly inline across mobile phones and desktop monitors, the workspace eliminates side-by-side form clutter, paywall traps, decorative gradients, and permanent notification banners. Users type directly onto the exact A4 layout that exports 1:1 to PDF and DOCX.

## Brand Identity ("Segel Aksara")

AksaraCV's visual identity is governed by the **[BRAND.md](./BRAND.md)** Brand Book and anchored by the **Segel Aksara** (*Script Seal*) monogram — a split fountain-pen nib forming the letter **"A"**, paired with an emerald breather-hole dot and a Harvard horizontal baseline rule inside an Ink Charcoal (`#111827`) rounded tile (`rx="12"`):

- **React Brand Components (`src/components/ui/aksara-logo.tsx`)**: Use `<AksaraLogo size="responsive" />` in `DocsHeaderBar` (`28px` badge on `360px` mobile → `32px` at `sm` → `36px` at `md+` to guarantee `0px` horizontal overflow) and `<AksaraLogo size="sm" />` in `MobileNavDrawer`. Use `<AksaraMark />` for standalone symbols (`badge`, `mark`, `seal`). Keep `/wawancara` ultra-minimal without extra brand header chrome.
- **Calibrated Emerald On Dark (`#24B47E`)**: Inside `#111827` dark tiles and dark-surface lockups, swap `#0D6E4F` for `#24B47E` (`{colors.emerald-on-dark}`, `6.68:1` WCAG AA) so the breather dot, baseline rule, and `CV` accent remain crisp and legible.
- **Portable Tokens & Brand Assets**: W3C DTCG tokens live in `src/styles/brand/tokens.json`, framework-free CSS custom properties in `src/styles/brand/brand-tokens.css`, vector/raster master assets in `public/brand/{logos,symbols,icons,social}/`, and PWA/social entrypoints in `public/site.webmanifest`, `src/app/icon.svg`, `src/app/apple-icon.png`, and `src/app/opengraph-image.png`.

## Colors

The palette follows a strict **60-30-10 editorial print distribution** and enforces **WCAG 2.2 Level AA (`>= 4.5:1`)** contrast across all interactive copy and inline placeholders:

- **Recessed Desk Surface (`{colors.surface-subtle}` — `#F3F1EC`)**: Universal desk backdrop beneath the centered physical A4 sheets.
- **Warm Cotton Chrome (`{colors.neutral}` — `#FAF9F6`)**: Secondary toolbars, slide-over drawers, and subtle menu hover backgrounds.
- **Crisp A4 Paper (`{colors.surface}` — `#FFFFFF`) & Press Ink (`#000000` on sheet / `#111827` in chrome)**: Reserved for the actual-fit A4 canvas, header bar, modals, and interactive cards.
- **Ink Charcoal (`{colors.primary}` — `#111827`) & (`{colors.on-primary}` — `#FFFFFF`)**: Headings, primary prose, dark active pills, hover-state primary CTAs, and high-contrast floating `ErrorToast` surfaces.
- **Archival Slate (`{colors.secondary}` — `#4B5563`)**: Secondary labels, page counters, metadata captions, and helper copy (`7.56:1` on white).
- **Accessible Placeholder Slate (`{colors.placeholder}` — `#6B7280`)**: Inline Harvard sheet placeholder prompts (`4.83:1` on white — passes WCAG AA while remaining visually lighter than `#000000` user ink).
- **Deep Emerald (`{colors.tertiary}` — `#0D6E4F`) & (`{colors.on-tertiary}` — `#FFFFFF`)**: Reserved strictly for primary download/confirmation CTAs, light-surface `CV` wordmark accent, active focus rings on the A4 sheet, and passing ATS verification badges (`6.25:1`). On `#111827` dark badge tiles and dark surfaces, use **Calibrated Emerald On Dark (`{colors.emerald-on-dark}` — `#24B47E`, `6.68:1`)**.
- **Hairline Rule (`{colors.outline}` — `#E5E7EB`)**: Draws `1px solid` architectural borders around headers, menus, drawers, and physical A4 sheet boundaries.
- **Amber Seal (`{colors.warning}` — `#B45309`)**: Signals multi-page warnings (`2 Hal. A4`) and moderate ATS scores (`60–79`).
- **Crimson Proof Mark (`{colors.error}` — `#B91C1C`)**: Communicates destructive actions, low ATS scores (`< 60`), and validation alerts (`6.47:1`).

## Typography

Typographic roles strictly separate **document ink** from **studio interface chrome**:

- **Pure Harvard A4 Document (`{typography.cv-sheet}`) — Source Serif 4**: Used exclusively inside `#aksara-a4-editor-sheet`, `#aksara-a4-print-sheet`, and `SamplePreviewModal` (`25px` bold uppercase name, `12.5px` italic headline, `12px` bold tracked section headings, `11.5px` body bullets at `1.45` line-height).
- **Studio UI & Brand Chrome (`{typography.h1}`, `{typography.h2}`, `{typography.body-md}`, `{typography.label-sm}`) — Plus Jakarta Sans (`400–800`)**: Crisp sans-serif hierarchy for the `AksaraCV` wordmark (`800`/`700`), navigation headers, drawers, dialogs, and controls.
- **Telemetry & Zoom Metrics (`{typography.mono-metric}`) — JetBrains Mono (`400–600`)**: Enforces `font-variant-numeric: tabular-nums` on ATS scores (`93/100`), page count badges (`1 Hal. A4`), and zoom percentages (`45%`, `100%`).

## Layout

- **Desktop Studio (`>= 768px`)**: Sticky 2-tier Google Docs header (`DocsHeaderBar`: `<AksaraLogo size="responsive" />` + DOCX/PDF CTAs on Tier 1; Undo/Redo, compact Google Docs Zoom dropdown (`100% ▾`), File menu with direct PDF/DOCX/Impor CV/JSON actions, direct `Impor CV` trigger, Sample Preview, Section Toggles/Ordering, ID/EN Locale, Page Counter, ATS Drawer pill, and collapsible Tier 1 chevron toggle (`Ctrl+Shift+F`) on Tier 2) above a centered, horizontally scrollable stage hosting stacked `794×1123px` A4 sheets separated by a `28px` gap.
- **Mobile Studio (`< 768px`)**: Ultra-slim `56px` single-row sticky top bar (`44px` touch targets: Hamburger menu, responsive `<AksaraLogo size="responsive" />`, ATS score pill, and `Unduh ▾` dropdown) backed by a slide-over left `MobileNavDrawer` holding `<AksaraLogo size="sm" />`, Undo/Redo, mobile A4 Zoom controls, File actions including `Impor CV`, Sample Previews, and Section Ordering.
- **Actual-Fit Canvas, Zoom & Distraction-Free AI Interview (`/wawancara`)**: The A4 sheet never reflows responsively into narrow mobile columns. `useCanvasZoom` computes a `Math.floor`-bounded Fit-to-Width scale (`45%` on `390px`, `41%` on `360px`, capped at `100%` on desktop), controlled via the Tier 2 desktop dropdown (`Ctrl +`, `Ctrl -`, `Ctrl 0`) and `MobileNavDrawer` (while `SamplePreviewModal` retains its own floating `ZoomControls`). The bottom-right floating slot hosts a calm editorial `InterviewFab` pill (`#111827`, `44px`, emerald `Sparkles` icon, `no-print`) that opens the distraction-free `/wawancara` conversational studio (ultra-thin `← Kembali` + stage indicator strip, centered chat viewport, and focused reply composer).
- **Zero-Height Floating Entry Controls**: Entry toolbars (`+ Poin`, `↑`, `↓`, `Hapus`) and bullet delete controls float out-of-flow on hover/focus (`>= 24×24px` at 100% zoom) and apply inverse-scale compensation below `75%` zoom so mobile tap targets stay `>= 24px` without distorting live A4 pagination.

## Elevation & Depth

Hierarchy relies on **tonal paper layering and `1px` architectural borders** rather than decorative gradients:

- **Desk Canvas (`0dp`)**: `{colors.surface-subtle}` (`#F3F1EC`).
- **Sticky Navigation Chrome (`1dp`)**: `{colors.surface}` with `1px solid {colors.outline}` bottom border and subtle `0 1px 4px rgba(17, 24, 39, 0.04)` shadow.
- **Physical A4 Paper Sheets (`2dp`)**: `{colors.surface}` with `1px solid {colors.outline}` and crisp bond-paper elevation (`0 6px 28px rgba(17, 24, 39, 0.08), 0 1px 4px rgba(17, 24, 39, 0.05)`).
- **Floating Overlays (`3dp`)**: `InterviewFab` pill (`z-30`), `SamplePreviewModal` `ZoomControls`, slide-over drawers & `SamplePreviewModal` (`z-50`), `ErrorToast` (`z-50`, `bottom-20` on mobile to clear `InterviewFab`), and destructive `ConfirmDialog` (`z-60`).

## Shapes

- **Sharp Print Edge (`0px`)**: Strictly enforced on `#aksara-a4-editor-sheet` and `#aksara-a4-print-sheet` to mirror real trimmed A4 paper.
- **Architectural Controls (`4px`)**: Applied to buttons, header inputs, menus, and entry action pills.
- **Dialogs & Toasts (`8px`)**: Applied to `ConfirmDialog`, `ErrorToast`, `SamplePreviewModal` (desktop), and `DossierCard`.
- **Telemetry & Zoom Pills (`9999px`)**: Reserved for `AtsBadge`, page-count pills, sample switcher tabs, and the floating `ZoomControls` capsule.

## Interaction, Accessibility & Feedback Rules

- **Focus Trapping & Scroll Lock**: Every modal and slide-over drawer (`MobileNavDrawer`, `AtsDrawer`, `CvImportModal`, `TranslateCvDialog`, `SamplePreviewModal`, `ExportFilenameDialog`, `ConfirmDialog`, `AiRewriteDrawer`) uses `useDialogA11y` to move initial focus inside, trap `Tab`/`Shift+Tab`, restore focus on close, and lock background body scroll.
- **Reversibility & Error Prevention**: Destructive and overwrite actions (*Kosongkan Lembar Ini*, replacing a populated sheet via *Muat Contoh* or *Impor Cadangan JSON*) require explicit confirmation via `ConfirmDialog` (`role="alertdialog"`) and remain reversible via Undo (`Ctrl+Z`). Whole-CV AI translations apply directly as a single Undo snapshot accompanied by an inline `Urungkan` toast action.
- **Zero Permanent Banners**: Transient errors and reversible success confirmations appear exclusively in a bottom-center `ErrorToast` (`4s` error / `6s` actionable success auto-dismiss, pauses on hover/focus, dismissible via button or `Escape`, positioned `bottom-20` on mobile to clear `InterviewFab`).

## Do's and Don'ts

- **Do** keep `#aksara-a4-editor-sheet` fixed at `794px` width with `0px` border radius and zero HTML `<table>` layouts for strict 1:1 print parity and ATS compliance.
- **Do** preserve `44px` tap targets on mobile navigation controls and `>= 24px` minimum targets on desktop/floating inline controls.
- **Do** ensure all user-facing copy uses honest, plain **Bahasa Indonesia** without SaaS marketing buzzwords.
- **Don't** add gradients, neon blur orbs, profile photo placeholders, multi-column CV grids, paywall gates, or permanent workspace banners.
- **Don't** mutate document height with in-flow helper buttons that break 1:1 live-to-print A4 pagination.
