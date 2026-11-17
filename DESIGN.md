---
version: "alpha"
name: "AksaraCV"
description: "An editorial-grade ATS resume & CV studio modeled on Harvard broadsheet typography, warm archival cotton paper, and honest emerald verification ink."
colors:
  primary: "#111827"
  on-primary: "#FFFFFF"
  secondary: "#4B5563"
  on-secondary: "#FFFFFF"
  tertiary: "#0D6E4F"
  on-tertiary: "#FFFFFF"
  neutral: "#FAF9F6"
  surface: "#FFFFFF"
  on-surface: "#111827"
  surface-subtle: "#F3F1EC"
  outline: "#E5E7EB"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  error: "#B91C1C"
  on-error: "#FFFFFF"
typography:
  display-lg:
    fontFamily: "Instrument Serif"
    fontSize: "48px"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  h1:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "36px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  h2:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.02em"
  mono-metric:
    fontFamily: "JetBrains Mono"
    fontSize: "13px"
    fontWeight: 500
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
  alert-error:
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-error}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: "{spacing.md}"
---

# AksaraCV Design System

## Overview

AksaraCV evokes the tactile calm of a **Harvard Career Office broadsheet dossier printed on warm archival cotton paper (`#FAF9F6`), marked with deep charcoal press ink (`#111827`) and a single Emerald verification stamp (`#0D6E4F`)**.

Designed for Indonesian and global job seekers crafting ATS-compliant CVs across mobile phones and desktop split-pane editors, the interface strips away paywall-era SaaS clutter, decorative gradients, and visual anxiety. Every workspace pixel reinforces clarity: the left rail collects structured career facts, while the right sheet renders an exact A4 print-ready preview in real time.

## Colors

The palette follows a strict **60-30-10 editorial print distribution** and enforces WCAG 2.2 AA (`>= 4.5:1`) text contrast across all interactive controls:

- **Warm Cotton Paper (`{colors.neutral}`)**: Serves as the universal application canvas and editor desk backdrop; never pure `#FFFFFF` on full-bleed backgrounds.
- **Recessed Folio Tray (`{colors.surface-subtle}`)**: Grounds sidebars, template drawers, and inactive tab wells beneath elevated dossier sheets.
- **Crisp Dossier Sheet (`{colors.surface}`) & Press Ink (`{colors.on-surface}`)**: Reserved for the live A4 CV preview sheet, form inputs, and structured cards.
- **Ink Charcoal (`{colors.primary}`) & (`{colors.on-primary}`)**: Carries all headings, primary prose, and hover-state dark buttons; never pure `#000000`.
- **Archival Slate (`{colors.secondary}`) & (`{colors.on-secondary}`)**: Renders helper captions, section step counters, and secondary metadata labels.
- **Deep Emerald (`{colors.tertiary}`) & (`{colors.on-tertiary}`)**: Appears exclusively on the primary CTA (`button-primary`, e.g., *"Unduh PDF Gratis"*) and passing ATS verification badges (`badge-ats-pass`).
- **Hairline Rule (`{colors.outline}`)**: Draws `1px solid` structural borders around inputs, cards, and split-pane dividers.
- **Amber Seal (`{colors.warning}`) & (`{colors.on-warning}`)**: Signals ATS keyword gaps or formatting warnings inside `badge-ats-warn` pills.
- **Crimson Proof Mark (`{colors.error}`) & (`{colors.on-error}`)**: Communicates validation errors and missing required fields inside `alert-error` banners.

## Typography

Typographic hierarchy separates **editorial authority** on marketing surfaces from **high-legibility precision** inside the CV builder and ATS telemetry:

- **Display (`{typography.display-lg}`) — Instrument Serif**: Used sparingly for landing hero headlines and editorial pull-quotes. Never used inside form labels or dense builder toolbars.
- **Headings (`{typography.h1}`, `{typography.h2}`) — Plus Jakarta Sans**: Bold (`700`) and SemiBold (`600`) structural anchors with tight tracking (`-0.02em` to `-0.01em`) for Indonesian and English readability.
- **Body & UI Controls (`{typography.body-md}`, `{typography.label-sm}`) — Plus Jakarta Sans**: Default interface copy (`16px`, `1.6` line-height) and crisp `13px` control labels.
- **ATS Telemetry & Metrics (`{typography.mono-metric}`) — JetBrains Mono**: Enforces `font-variant-numeric: tabular-nums` on ATS compatibility scores, keyword match percentages, and character counts.

## Layout

- **Landing & SEO Pages**: 12-column responsive CSS grid centered within a `1200px` maximum container width, anchored on an `8px` spatial unit (`{spacing.xs}` through `{spacing.2xl}`).
- **Split-Pane CV Builder (Desktop `>= 1024px`)**: Dual-column asymmetric workspace—a `45%` scrollable structured form editor over `{colors.neutral}` paired with a sticky `55%` live A4 CV canvas framed by `{colors.surface-subtle}`.
- **Mobile Builder (`< 1024px`)**: Single-column editor with a persistent bottom action bar (`44px` minimum tap targets) to toggle between **Edit** and **Preview PDF** without horizontal scrolling.

## Elevation & Depth

Hierarchy relies on **tonal paper layering and `1px` architectural hairline borders (`{colors.outline}`)** rather than heavy drop shadows:

- **Desk Canvas (`0dp`)**: `{colors.neutral}` background.
- **Tray & Navigation Chrome (`1dp`)**: `{colors.surface-subtle}` separated by `1px solid {colors.outline}`.
- **Dossier Card & Inputs (`2dp`)**: `{colors.surface}` with `1px solid {colors.outline}` border and zero blur.
- **A4 Print Sheet (`3dp`)**: `{colors.surface}` framed by `1px solid {colors.outline}` and a subtle crisp paper shadow (`0 4px 20px rgba(17, 24, 39, 0.06)`) to evoke physical bond paper resting on a desk.

## Shapes

Corner geometry remains disciplined and editorial across all viewports:

- **Sharp Print Edge (`{rounded.none}` — `0px`)**: Strictly used for the rendered A4 CV document preview itself, mimicking real trimmed paper.
- **Architectural Controls (`{rounded.sm}` — `4px`)**: Applied to `button-primary`, `button-secondary`, `input-field`, and `alert-error`.
- **Workspace Containers (`{rounded.md}` — `8px`)**: Applied to `card-dossier`, template selector tiles, and modal dialogs.
- **Large Feature Panels (`{rounded.lg}` — `12px`)**: Reserved for hero showcase frames and AI prompt drawers.
- **Telemetry Pills (`{rounded.full}` — `9999px`)**: Reserved exclusively for compact status pills (`badge-ats-pass`, `badge-ats-warn`).

## Components

- **Primary Action (`button-primary` / `button-primary-hover`)**: Minimum `44px` height, `{colors.tertiary}` fill transitioning to `{colors.primary}` on hover, `{colors.on-tertiary}` text, `{rounded.sm}` radius, horizontal padding `{spacing.md}`. Limited to one primary action per viewport (e.g., *"Buat CV Gratis"* or *"Unduh PDF"*).
- **Secondary Action (`button-secondary`)**: Minimum `44px` height, `{colors.surface}` fill, `1px solid {colors.outline}` border, `{colors.primary}` text, `{rounded.sm}` radius.
- **Dossier Card (`card-dossier`)**: `{colors.surface}` fill, `{colors.on-surface}` ink, `1px solid {colors.outline}` border, `{rounded.md}` corners, `{spacing.lg}` internal padding.
- **Form Input (`input-field`)**: Minimum `44px` height, `{colors.surface}` fill, `1px solid {colors.outline}` resting border shifting to `2px solid {colors.tertiary}` on focus, `{rounded.sm}` radius.
- **ATS Status Pills (`badge-ats-pass` / `badge-ats-warn`)**: Compact `{rounded.full}` pills using `{typography.mono-metric}` for scores (e.g., `ATS 94/100`) and keyword diagnostics.
- **Error Banner (`alert-error`)**: `{colors.error}` background with `{colors.on-error}` text, `{rounded.sm}` corners, and `{spacing.md}` padding.

## Do's and Don'ts

- **Do** preserve the `60-30-10` surface ratio—keep `{colors.neutral}` as the calm desk backdrop and reserve `{colors.tertiary}` strictly for primary CTAs and verified ATS pass states.
- **Do** enforce `44px` minimum touch targets on every mobile and desktop form control (`button-primary`, `button-secondary`, `input-field`) and apply `tabular-nums` on all ATS scores.
- **Do** keep the A4 CV preview sheet at `{rounded.none}` (`0px`) corners so users judge exact print margins accurately.
- **Don't** introduce purple-indigo gradients, neon glow blurs, floating 3D shapes, or unapproved inline hex colors outside the `colors:` token map.
- **Don't** place paywall locks, blurred preview overlays, or surprise pricing modals over the PDF download flow—every core export control must use transparent, honest states.
- **Don't** mix bubbly `24px` pill containers with `4px` architectural controls, or exceed two font families (`Instrument Serif` + `Plus Jakarta Sans`, plus `JetBrains Mono` strictly for metrics) in a single view.
