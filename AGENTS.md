# AGENTS.md — AksaraCV Repository Instructions

## Overview & Tech Stack

Operational instructions for AI coding agents working in `aksara-cv`, a local-first Google Docs-style Pure Harvard ATS CV web application.

- **Stack:** Next.js 16 (App Router), React 19, TypeScript 6 (`strict: true`), Tailwind CSS v4, Zustand v5 + IndexedDB, Zod v4, `docx`, Vitest v5, Playwright.
- **Entry & UI:** `src/app/page.tsx` -> `src/components/editor/cv-editor-workspace.tsx` (single-document actual-fit `794×1123px` A4 canvas, `useA4Pagination`, `useCanvasZoom`, `DocsHeaderBar` with Google Docs-style Tier 2 Zoom dropdown, `Impor CV` trigger, smart `EN | ID` locale switcher & collapsible Tier 1 chevron, `MobileNavDrawer` with mobile Zoom, `Impor CV` & `Terjemahkan CV`, bottom-right `InterviewFab` linking to `/wawancara`, `CvImportModal`, `TranslateCvDialog`, `SamplePreviewModal`, `ExportFilenameDialog`, `AtsDrawer`, `ConfirmDialog`, `ErrorToast`). Distraction-free AI Interview page: `src/app/wawancara/page.tsx` -> `src/components/interview/ai-interview-studio.tsx` + `src/components/interview/use-interview-tts.ts` + `src/app/api/ai/interview/route.ts` + `src/app/api/ai/tts/route.ts`. Legacy routes (`/buat-cv`, `/template-ats`, `/cek-ats`) redirect to `/`.
- **Export & Print:** `src/lib/pdf-builder.ts` + `src/app/api/export/pdf/route.ts` for direct ATS-safe vector `.pdf` downloads (embedded `Source Serif 4`); `src/components/preview/cv-preview.tsx` (`#aksara-a4-print-sheet`) for `@media print` parity; `src/lib/docx-builder.ts` + `src/app/api/export/docx/route.ts` for Pure Harvard OOXML `.docx`.
- **State & Domain:** `src/store/cv-store.ts` (Zustand + `indexeddb-storage.ts`), `src/lib/cv-schema.ts`, `src/lib/ats-scorer.ts`, `src/lib/ai-interview.ts`, `src/lib/ai-import.ts`, `src/lib/ai-translate.ts`.
- **AI Features:** Distraction-free AI Interview (`/wawancara` + `POST /api/ai/interview` + `POST /api/ai/tts`), AI PDF/DOCX CV Import (`CvImportModal` + `POST /api/ai/import-cv`, `4 MB` cap, multimodal PDF & `mammoth` DOCX extraction via `gemini-4-hydrogen` with auto `ID`/`EN` locale detection and live ATS preview, zero fake local fallback), and Cross-Language CV Translation (`TranslateCvDialog` + `POST /api/ai/translate`, whole-document ATS-aware structured JSON `EN ↔ ID` translation with verbatim fact/ID preservation, direct A4 apply & 1-step Undo toast, zero fake local fallback) are enabled by default using server `GEMINI_API_KEY` (`gemini-4-hydrogen` default with generation-aware `thinkingConfig` — `LOW` for turns/import/translate, `MEDIUM` for finalize — running in Full Career Coach mode with up to 5 per-entry probes tracked via `topicKey`, 120-message capacity, embedded `ats-scorer.ts` rubric + optional target JD + live ATS preview card, and `gemini-3.8-flash-tts` via Interactions API with voice `Sulafat` (muted by default; opt-in single-call per-turn synthesis with automatic `gemini-3.8-flash-lite-tts` 429 fallback and silent timed cooldown; header Mute hard-disconnects `/api/ai/tts` with a shared `AbortController` so muted turns spend zero TTS tokens; no fake local fallback). Legacy inline AI Co-Writer (`/api/ai/rewrite`) remains opt-in (`NEXT_PUBLIC_ENABLE_AI=false`; activates only when `NEXT_PUBLIC_ENABLE_AI === "true"`).
- **Pointers:** See [README.md](./README.md), [BRAND.md](./BRAND.md), [DESIGN.md](./DESIGN.md), [CHANGELOG.md](./CHANGELOG.md), [CONTRIBUTING.md](./CONTRIBUTING.md), and [docs/adr/](./docs/adr/).

## Verified Commands (Package Manager: `npm`)

### Setup, Dev & Production Build

- Install dependencies: `npm install`
- Development server: `npm run dev`
- Production build: `npm run build`
- Production preview: `npm run start`

### Testing (Single-Test First Rule)

Always run targeted single tests first before running the entire suite:

- **Single test file:** `npx vitest run src/lib/ats-scorer.test.ts` (or `npm test -- src/lib/ats-scorer.test.ts`)
- **Single test case:** `npx vitest run src/components/editor/cv-editor.test.tsx -t "ConfirmDialog"`
- **Full unit suite (Vitest):** `npm test`
- **Full E2E suite (Playwright):** `npm run test:e2e` (set `PLAYWRIGHT_PORT=3000` to reuse a running dev server)

### Formatting, Lint & Typecheck Gates

- Check formatting: `npm run format:check` (auto-fix: `npm run format`)
- Lint: `npm run lint`
- Typecheck: `npm run typecheck`

## Code Style & Architectural Conventions

- **Language Policy:** User-facing UI copy, ARIA labels, and error messages MUST use natural **Bahasa Indonesia**; code identifiers, comments, docstrings, PRs, and Git commit messages MUST be **English**.
- **Strict 1:1 A4 Print Parity:** `#aksara-a4-editor-sheet` MUST remain fixed at `794px` width with `rounded-none` (`0px`) and zero HTML `<table>` layouts. Floating inline controls MUST consume `0px` in normal document flow.
- **Accessibility (WCAG 2.2 AA):** All modals and drawers MUST use `src/components/editor/use-dialog-a11y.ts` (initial focus, `Tab` trap, focus restoration, body scroll lock). Mobile navbar buttons MUST stay `>= 44px`; desktop/floating controls `>= 24×24px`; inline placeholders `#6b7280` (`4.83:1`).
- **Destructive Actions:** Document-level destructive and overwrite actions (_Kosongkan Lembar Ini_, overwriting a populated sheet via _Muat Contoh_ or _Impor Cadangan JSON_) MUST be guarded by `ConfirmDialog` and remain reversible via Undo (`Ctrl+Z`).
- **Commits, Versioning & PRs:** Follow GitHub Flow, Conventional Commits 1.0.0, and semi-linear merges into `main`. Every user-facing merge into `main` (`feat`, `fix`, `perf`, breaking) MUST bump the SemVer version (automated via `.github/workflows/release-please.yml` + `release-please-config.json`); internal-only merges (`docs`, `chore`, `ci`, `test`, internal `refactor`) do not bump the version. Verify `format:check`, `lint`, `typecheck`, `test`, and `test:e2e` before opening a PR.

## Boundaries & "Never Do" Rules

- **Never** edit generated or vendor directories: `dist/`, `build/`, `.next/`, `node_modules/`, `test-results/`, `playwright-report/`.
- **Never** manually edit `package-lock.json` or stage/commit `.env`, `.env.local`, API keys, credentials, or secrets.
- **Never** introduce paywall locks, profile photo boxes, decorative gradients/neon glows, or permanent workspace banners violating [DESIGN.md](./DESIGN.md).
- **Never** push directly to `main`, bypass hooks (`--no-verify`), or run remote write/release commands (`git push`, `git tag`, `gh release`) without explicit user approval.
- **Never** enable AI Co-Writer by default (`NEXT_PUBLIC_ENABLE_AI` must stay opt-in `=== "true"`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
