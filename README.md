# AksaraCV

> **Google Docs-style Pure Harvard ATS CV studio berbahasa Indonesia berbasis Next.js — gratis tanpa paywall saat unduh PDF & DOCX, dengan lembaran A4 actual-fit multi-halaman, skor ATS live, dan kenyamanan penuh di HP maupun desktop.**

[![Version](https://img.shields.io/badge/Version-1.10.0-111827?style=flat-square)](./CHANGELOG.md)
[![CI](https://github.com/nawawwow/aksara-cv/actions/workflows/ci.yml/badge.svg)](https://github.com/nawawwow/aksara-cv/actions/workflows/ci.yml)
[![Next.js](https://img.shields.io/badge/Next.js-16-111827?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-0D6E4F?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0D6E4F?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Design System](https://img.shields.io/badge/Design_Spec-DESIGN.md-B45309?style=flat-square)](./DESIGN.md)
[![Brand Book](https://img.shields.io/badge/Brand_Book-BRAND.md-0D6E4F?style=flat-square)](./BRAND.md)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-4B5563?style=flat-square)](./LICENSE)

**Live Demo:** [aksara-cv.nawawwow.my.id](https://aksara-cv.nawawwow.my.id) · **Release & Demo Videos:** [v1.10.0](https://github.com/nawawwow/aksara-cv/releases/tag/v1.10.0)

---

## Visual Showcase & Demo

![AksaraCV Desktop Pure Harvard A4 Editor](./docs/images/desktop-editor.png)

| Slide-Over ATS Diagnostics & JD Matcher | Distraction-Free AI Interview Studio (`/wawancara`) | Mobile Fit-to-Width A4 Editor (`390×844`) |
| :---: | :---: | :---: |
| ![AksaraCV ATS Diagnostics Drawer](./docs/images/desktop-ats-drawer.png) | ![AksaraCV AI Career Coach Interview Studio](./docs/images/desktop-interview.png) | ![AksaraCV Mobile A4 Editor](./docs/images/mobile-editor.png) |

**Video Walkthroughs (GitHub Release `v1.10.0`):**
- [Desktop Walkthrough Video (16:9 MP4)](https://github.com/nawawwow/aksara-cv/releases/download/v1.10.0/aksara-cv-demo-desktop-16x9.mp4)
- [Mobile Walkthrough Video (9:16 MP4)](https://github.com/nawawwow/aksara-cv/releases/download/v1.10.0/aksara-cv-demo-mobile-9x16.mp4)

---

## Overview & Key Features

**AksaraCV** is a local-first, Indonesian-language (`id-ID`) web application built to eliminate two persistent pain points for job seekers: CV builders that lock PDF downloads behind surprise paywalls and decorative multi-column layouts that break Applicant Tracking System (ATS) parsers.

All interface copy, guided placeholders, sample Indonesian profiles, and ATS diagnostics are authored natively in **Bahasa Indonesia**, adhering to the editorial visual language specified in [DESIGN.md](./DESIGN.md).

### Core Product Capabilities

- **Google Docs-Style Inline Pure Harvard Editor (`/`):** Opens directly onto a centered, distraction-free Pure Harvard A4 canvas (`Source Serif 4`, crisp `0px` corners, single-column monochrome hierarchy, zero photo boxes) with accessible inline placeholder prompts.
- **Actual-Fit Multi-Page A4 Canvas, Page-Budget Headroom & Google Docs Toolbar Zoom:** Locks the live sheet to true physical A4 proportions (`794×1123px` at 96 DPI) across desktop and mobile with live multi-page pagination (`useA4Pagination`), real-time remaining line headroom inside the A4 page capsule (`Sisa ~N brs` / `Penuh` + tight-margin warning), zoom-invariant page breaks, responsive Fit-to-Width scaling (`useCanvasZoom`), compact Tier 2 desktop Zoom dropdown (`100% ▾`, `Ctrl +`, `Ctrl -`, `Ctrl 0`), mobile Zoom controls in `MobileNavDrawer`, and a collapsible Tier 1 navbar (`Ctrl+Shift+F`).
- **Distraction-Free AI CV Interview Mode (`/wawancara`):** Accessed from the hover-expanding bottom-right `Wawancara AI` FAB, conducts deep Full Career Coach multi-bubble interviews (up to 5 per-entry STAR/CAR probes, 120-message capacity with context compaction, `1 Hal. A4` / `2 Hal. A4` length targeting, full `ats-scorer.ts` rubric awareness, optional Target Job Description matching, live ATS score preview card, and selective per-section review checkboxes before merging) powered by Gemini (`gemini-4-hydrogen` default via server `GEMINI_API_KEY`) with muted-by-default opt-in single-call Indonesian voice speech (`gemini-3.8-flash-tts` via `POST /api/ai/tts`, voice `Sulafat`, automatic `gemini-3.8-flash-lite-tts` 429 fallback and silent timed cooldown) and a minimalist icon-only sound toggle that hard-disconnects the TTS service (`AbortController`, zero TTS token spend when muted). Builds a CV from scratch or enriches an existing CV with fuzzy-deduplicated non-destructive merge and 1-step Undo (`Ctrl+Z`).
- **Compact Mobile Navigation & Thumb Ergonomics:** Features a `56px` single-row mobile top bar (`44px` touch targets), slide-over left menu drawer (`MobileNavDrawer`), compact `56px` read-only `SamplePreviewModal` with dropdown switcher and independent modal zoom, and inverse-scaled focus controls at small zoom levels.
- **Zero-Paywall Direct Vector PDF & OOXML DOCX Export:** Generates and downloads ATS-safe, selectable-text Pure Harvard `.pdf` files directly via `POST /api/export/pdf` (with embedded `Source Serif 4` fonts, lossless non-Latin Unicode transliteration via `pdf-text.ts`, and clickable contact links — no browser Print dialog required), keeps a 1:1 semantic `@media print` mirror (`#aksara-a4-print-sheet`) for `Ctrl+P`, and generates Pure Harvard `.docx` files via `POST /api/export/docx` (both with per-IP rate limiting and strict Zod schema validation). Empty placeholder fields are omitted automatically on export.
- **AI PDF & DOCX CV Import (`Impor CV` & `POST /api/ai/import-cv`):** Drag-and-drop modal accessible from the Tier 2 toolbar, desktop `File` menu, and `MobileNavDrawer` supporting `.pdf` (native multimodal parsing via `gemini-4-hydrogen` for single-column, 2-column Canva, and scanned PDFs) and `.docx` (server-side `mammoth` extraction → structured JSON) up to 4 MB, with auto-detected `ID`/`EN` locale, live deterministic ATS score preview, 1-click post-import handoffs to the ATS Drawer or `/wawancara`, `ConfirmDialog` overwrite protection, and 1-step Undo (`Ctrl+Z`).
- **Cross-Language CV Translation (`EN ↔ ID` via `TranslateCvDialog` & `POST /api/ai/translate`):** Smart `EN | ID` switcher (instant `0ms` header toggle on blank sheets; 2-option modal offering whole-CV AI translation or instant header-only switch on populated sheets) plus explicit `Terjemahkan CV (EN ↔ ID)` entries in the desktop `File` menu and `MobileNavDrawer` (also normalizing mixed-language CVs). Powered by whole-document structured Gemini JSON (`gemini-4-hydrogen`) with page-aware 1-page conciseness preservation, verified ATS active verb injection, strict verbatim preservation of metrics, GPA, contact channels, company/institution names, and tech stacks, direct A4 application, and 1-step Undo (`Ctrl+Z` + inline `Urungkan` toast).
- **Read-Only Indonesian Sample Preview:** Lets users inspect three curated Indonesian Harvard CV profiles (*Software Engineer*, *Fresh Graduate Manajemen*, *Admin Operasional & Logistik*) in actual-fit A4 preview before applying them to the active sheet (guarded by `ConfirmDialog` + Undo).
- **Slide-Over ATS Diagnostics & Job Description Matcher:** Evaluates section completeness, measurable impact metrics (excluding software/product version numbers), leading action verbs, and phrase-aware bigram keyword coverage live against a pasted target job description, with direct action triggers into `/wawancara` or opt-in AI Co-Writer to close ATS gaps.
- **Accessible Guardrails & Non-Intrusive Feedback:** Uses focus-trapped accessible dialogs (`useDialogA11y`), explicit confirmation dialogs (`ConfirmDialog`) for destructive resets/overwrites, `ExportFilenameDialog` before saving files, and a floating bottom-center `ErrorToast` that pauses on hover/focus.
- **Local-First Persistence & Undo/Redo (No Login):** Persists the active CV document automatically in browser IndexedDB (with `localStorage` and memory fallbacks), supports 50-step Undo/Redo (`Ctrl+Z` / `Ctrl+Shift+Z`), custom section ordering, and 1-click `.json` backup export/import.
- **Optional Opt-In AI Co-Writer (`NEXT_PUBLIC_ENABLE_AI=true`):** Held disabled by default; when explicitly enabled, unlocks locale-aware (`en`/`id`), section-aware, and 4-mode (`balanced`, `concise_one_line`, `star_impact`, `keyword_align`) bullet rewriting via `POST /api/ai/rewrite` supporting Gemini (`gemini-4-hydrogen` default), session-only BYOK keys, and deterministic locale-matched fallback.

---

## Architecture

AksaraCV uses the **Next.js 16 App Router** with clear boundaries between the inline A4 editor workspace, the semantic print mirror, local-first IndexedDB persistence, the deterministic ATS scorer, and stateless API routes. See [ADR-0005](./docs/adr/0005-google-docs-inline-harvard-editor.md) for the architectural rationale behind the direct inline studio.

```mermaid
flowchart LR
    User["Job Seeker (Mobile / Desktop)"] --> EdgeWAF["Vercel Edge WAF & Security Headers"]
    EdgeWAF --> Editor["Inline Pure Harvard A4 Studio (/)"]
    EdgeWAF --> Interview["Distraction-Free AI Interview (/wawancara)"]
    Editor --> Analytics["Vercel Web Analytics & Speed Insights"]
    Interview --> Analytics
    Editor --> Zoom["Actual-Fit 794px Canvas & Zoom Engine"]
    Editor --> Store["Single-Document Store (Zustand + IndexedDB)"]
    Interview --> Store
    Editor --> ATS["Slide-Over ATS Drawer & JD Matcher"]
    Editor --> Sample["Read-Only Sample Preview Modal"]
    Editor --> ImportModal["PDF / DOCX Import Modal"]
    ImportModal --> ImportAPI["POST /api/ai/import-cv (Gemini 4 / Mammoth)"]
    Editor --> TranslateModal["Cross-Language Translate Dialog (EN <-> ID)"]
    TranslateModal --> TranslateAPI["POST /api/ai/translate (Gemini 4 ATS Translator)"]
    Interview --> InterviewAPI["POST /api/ai/interview (Gemini 4 Career Coach)"]
    Interview --> TtsAPI["POST /api/ai/tts (Gemini 3.8 Flash TTS)"]
    Editor --> PdfAPI["POST /api/export/pdf (PDFKit Vector Builder)"]
    Editor --> DocxAPI["POST /api/export/docx (OOXML Builder)"]
    Editor --> PrintMirror["Semantic Print Mirror (#aksara-a4-print-sheet)"]
    Editor -. "Opt-in (NEXT_PUBLIC_ENABLE_AI=true)" .-> AiAPI["POST /api/ai/rewrite (Gemini / Fallback)"]
    ImportAPI --> Upstash["Upstash Redis (Sliding-Window Rate Limit & Feature Metrics)"]
    TranslateAPI --> Upstash
    InterviewAPI --> Upstash
    TtsAPI --> Upstash
    PdfAPI --> Upstash
    DocxAPI --> Upstash
    AiAPI --> Upstash
    MetricsAPI["GET /api/metrics (Bearer-Protected Snapshot)"] --> Upstash
    PdfAPI --> PDF["Direct ATS-Safe .pdf Download"]
    DocxAPI --> DOCX["ATS-Safe .docx Download"]
    PrintMirror --> PrintFallback["@media print Fallback (Ctrl+P)"]
```

### Repository Structure

```text
aksara-cv/
├── AGENTS.md                  # AI coding agent operational instructions
├── BRAND.md                   # Segel Aksara brand book, verbal identity & asset taxonomy
├── CHANGELOG.md               # Keep a Changelog 1.1.0 release history
├── CONTRIBUTING.md            # Contribution, branching & commit standards
├── DESIGN.md                  # Normative design tokens & editorial UI guidelines
├── LICENSE                    # GNU Affero General Public License v3.0 (AGPLv3)
├── README.md                  # Project overview & developer onboarding
├── .env.local.example         # Environment variable reference template
├── .github/workflows/ci.yml   # GitHub Actions CI verification pipeline
├── docs/                      # Architecture Decision Records (ADRs 0001–0005), PRD, RFC, QA plans & README showcase images/
├── e2e/                       # Playwright desktop & mobile end-to-end test suite
├── public/
│   ├── brand/                 # Segel Aksara vector logos, symbols, PWA icons & 1200×630 OG card masters
│   └── site.webmanifest       # Standalone PWA manifest (id-ID, #111827 / #FAF9F6)
├── next.config.ts             # Next.js 16 config, CSP/security headers & LAN dev origins
├── package.json               # Dependencies & npm scripts
├── playwright.config.ts       # Playwright runner configuration
├── vitest.config.mts          # Vitest ESM unit/integration test configuration
└── src/
    ├── app/                   # App Router entry (/ editor, /wawancara, icon.svg, apple-icon.png, opengraph-image.png, redirects, robots/sitemap)
    │   └── api/               # Route handlers (/api/export/pdf, /api/export/docx, /api/ai/interview, /api/ai/tts, /api/ai/import-cv, /api/ai/translate, /api/metrics, opt-in /api/ai/rewrite)
    ├── components/
    │   ├── ats/               # ATS score gauge & JD keyword gap diagnostics
    │   ├── editor/            # Header bar, inline A4 sheet, pagination, zoom, import & translate modals, drawers, dialogs & toast
    │   ├── interview/         # Distraction-free /wawancara AI Career Coach & single-call TTS hook
    │   ├── preview/           # Semantic Pure Harvard A4 print mirror & sample renderer
    │   └── ui/                # Brand lockups (AksaraLogo, AksaraMark) & UI primitives (Button, Input, AtsBadge, DossierCard)
    ├── lib/                   # Pure domain logic (cv-schema, ats-scorer, ai-interview, ai-import, ai-translate, ai-route-guard, gemini-client, pdf-text, pdf-builder, docx-builder, export-pdf, rate-limit, redis, usage-metrics, request-ip)
    ├── store/                 # Single-document Zustand store & IndexedDB/localStorage/memory adapter
    └── styles/                # Tailwind CSS v4 tokens, portable W3C/CSS brand tokens (styles/brand/), inline field cues & @media print rules
```

---

## Prerequisites

Ensure the following tools are installed before running AksaraCV locally:

- **Node.js** `>= 20.0.0` (Node 22 LTS recommended, matching CI)
- **npm** `>= 10.0.0`
- **Git** `>= 2.40.0`

---

## Quick Start

Install dependencies, copy the environment template, and start the development server in under 30 seconds:

```bash
cd aksara-cv
npm install
cp .env.local.example .env.local
npm run dev
```

Open `http://localhost:3000` in your browser to launch the Pure Harvard inline CV editor directly. Legacy paths (`/buat-cv`, `/template-ats`, `/cek-ats`) redirect automatically to `/`.

> **LAN / Mobile Dev Testing:** In development mode, `next.config.ts` automatically registers `localhost`, `127.0.0.1`, and active IPv4 network interface addresses in `allowedDevOrigins` so you can test directly from a phone on the same Wi-Fi/Tailscale network (for example, `http://<your-lan-ip>:3000`).

---

## Environment

Configure `.env.local` based on [`.env.local.example`](./.env.local.example). Core CV editing, local persistence, ATS scoring, PDF printing, and DOCX export work without any third-party API keys.

| Variable | Description | Type | Default | Required |
| :--- | :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | Canonical base URL for OpenGraph, `robots.txt`, and `sitemap.xml` | `string` | `http://localhost:3000` | Yes |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | Default CV document header & placeholder locale (`en` for English, `id` for Bahasa Indonesia; UI remains Bahasa Indonesia) | `string` | `en` | Yes |
| `NEXT_PUBLIC_ENABLE_AI` | Opt-in toggle for AI Co-Writer UI & `/api/ai/rewrite` (`true` to enable; held off by default in `v1.0.0`) | `boolean` | `false` | No |
| `GEMINI_API_KEY` | Optional server-side Google Gemini API key powering `/api/ai/interview`, `/api/ai/tts`, `/api/ai/import-cv`, `/api/ai/translate` (active by default), and opt-in `/api/ai/rewrite` | `string` | `""` | No |
| `AI_MODEL_NAME` | Target Gemini model identifier used by `/api/ai/interview`, `/api/ai/import-cv`, `/api/ai/translate` (defaults to `gemini-4-hydrogen`), and `/api/ai/rewrite` | `string` | `gemini-4-hydrogen` | No |
| `AI_TTS_MODEL_NAME` | Target Gemini TTS model identifier used by `/api/ai/tts` via Interactions API | `string` | `gemini-3.8-flash-tts` | No |
| `AI_TTS_VOICE` | Prebuilt studio voice name used by `/api/ai/tts` | `string` | `Sulafat` | No |
| `KV_REST_API_URL` / `UPSTASH_REDIS_REST_URL` | Optional Upstash Redis REST endpoint for distributed sliding-window rate limiting & aggregate feature metrics | `string` | `""` | No |
| `KV_REST_API_TOKEN` / `UPSTASH_REDIS_REST_TOKEN` | Optional Upstash Redis REST token paired with the REST endpoint (falls back to in-memory limiter if omitted) | `string` | `""` | No |
| `METRICS_READ_TOKEN` | Bearer token required by `GET /api/metrics` (endpoint returns HTTP `404` when unset) | `string` | `""` | No |
| `NEXT_ALLOWED_DEV_ORIGINS` | Optional comma-separated extra dev hostnames/IPs allowed for Next.js 16 HMR | `string` | `""` | No |

---

## Usage

### 1. Run Locally in Development or Production Mode

```bash
# Development server (Turbopack + HMR)
npm run dev

# Production build & local preview
npm run build
npm run start
```

### 2. Score a CV Programmatically (`src/lib/ats-scorer.ts`)

```typescript
import { evaluateAtsScore } from "@/lib/ats-scorer";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";

const result = evaluateAtsScore(
  SAMPLE_CV_DRAFTS[0]!,
  "Dibutuhkan Frontend Engineer menguasai Next.js, TypeScript, PostgreSQL, dan Docker"
);

console.log(result.score, result.matchedKeywords, result.missingKeywords);
// Example output: 93 ["Next.js", "TypeScript", "PostgreSQL"] ["Docker"]
```

### 3. Generate an ATS-Safe Harvard `.pdf` or `.docx` via API

```bash
# Direct vector PDF (embedded Source Serif 4 fonts)
curl -X POST http://localhost:3000/api/export/pdf \
  -H "Content-Type: application/json" \
  -d @cv-backup.json \
  --output aksara-cv-harvard.pdf

# Pure Harvard OOXML DOCX
curl -X POST http://localhost:3000/api/export/docx \
  -H "Content-Type: application/json" \
  -d @cv-backup.json \
  --output aksara-cv-harvard.docx
```

Returns `HTTP 200` with `Content-Type: application/pdf` (for `/api/export/pdf`) or `application/vnd.openxmlformats-officedocument.wordprocessingml.document` (for `/api/export/docx`), `HTTP 400` with localized Indonesian validation errors on malformed data, `HTTP 413` above 512 KB, or `HTTP 429` if rate-limited (`30 req/min` per IP).

---

## Testing & Verification

Run targeted single tests first during development, then run full static checks, unit tests, production build, and Playwright E2E verification before releasing:

```bash
# Run a single unit test file
npm test -- src/lib/ats-scorer.test.ts

# Run the complete Vitest suite (30 files, 161 tests)
npm test

# Formatting, linting, and strict TypeScript checks
npm run format:check
npm run lint
npm run typecheck

# Install Playwright Chromium once (first setup) and run E2E suite (desktop + mobile)
npx playwright install chromium
npm run test:e2e

# Verify full Next.js production bundle
npm run build
```

---

## Documentation Index

- **[BRAND.md](./BRAND.md):** Segel Aksara brand strategy, verbal identity, WCAG 2.2 AA color/type system, and brand asset governance.
- **[DESIGN.md](./DESIGN.md):** Color tokens, typography scale, fixed A4 sheet geometry, and editorial UI rules.
- **[CHANGELOG.md](./CHANGELOG.md):** Semantic Versioning release history following Keep a Changelog 1.1.0.
- **[CONTRIBUTING.md](./CONTRIBUTING.md):** GitHub Flow branching, Conventional Commits, and PR verification rules.
- **[AGENTS.md](./AGENTS.md):** Concise operational constitution for AI coding agents working in this repository.
- **[docs/adr/](./docs/adr/):** Architecture Decision Records (`0001`–`0005`), including [ADR-0005](./docs/adr/0005-google-docs-inline-harvard-editor.md) covering the Google Docs-style Pure Harvard studio pivot.

---

## Contributing

Contributions are welcome! Please review [CONTRIBUTING.md](./CONTRIBUTING.md) and [DESIGN.md](./DESIGN.md) before opening a branch, keep user-facing copy in natural **Bahasa Indonesia**, write code and Conventional Commit messages in **English**, and verify all lint, typecheck, unit, and E2E gates pass.

---

## License

Distributed under the **GNU Affero General Public License v3.0 (GNU AGPLv3)**. See [LICENSE](./LICENSE) for full terms.
