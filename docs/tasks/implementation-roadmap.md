# Implementation Roadmap & Atomic Task Graph: AksaraCV MVP v1.0

- **Date**: 2026-11-17
- **Methodology**: Spec-Driven Development (SDD) + Test-Driven Development (TDD)
- **Rule**: Keep each task atomic (< 200 lines of net production code per task) on short-lived feature branches (`feat/*`, `chore/*`, `test/*`) from `main`.

---

## Dependency Graph

```mermaid
flowchart TD
    T1["T1: Next.js 15 + Tailwind v4 + DESIGN.md Tokens + CI"] --> T2["T2: CvDocument Zod Schema & Sample Fixtures"]
    T2 --> T3["T3: Deterministic ATS Scorer + Unit Tests"]
    T2 --> T4["T4: Zustand Store + IndexedDB Multi-Draft Adapter"]
    T2 --> T5["T5: DOCX OOXML Builder & /api/export/docx"]
    T1 --> T6["T6: Rate Limiter, AI Fallback & /api/ai/rewrite"]
    T1 --> T7["T7: DESIGN.md UI Primitives (44px Controls, Badges, Cards)"]
    T2 --> T8["T8: A4 Print Sheet & Harvard / Modern ATS Templates"]
    T4 --> T9["T9: Split-Pane Editor & Mobile Switcher (/buat-cv)"]
    T7 --> T9
    T8 --> T9
    T3 --> T9
    T5 --> T9
    T6 --> T9
    T3 --> T10["T10: Client File Extractor & /cek-ats (3-Mode Checker)"]
    T4 --> T10
    T7 --> T11["T11: Landing Page (/) & Template Showcase (/template-ats)"]
    T8 --> T11
    T9 --> T12["T12: Playwright E2E, Accessibility & Release Gate"]
    T10 --> T12
    T11 --> T12
```

---

## Task Breakdown

1. **T1 — Project Bootstrap & Design Tokens (`chore/1-bootstrap-nextjs`)**
   - Initialize Next.js 15+ (App Router, TypeScript `strict: true`), Tailwind CSS v4, Vitest, RTL, Playwright, ESLint, and GitHub Actions CI.
   - Configure `Instrument Serif`, `Plus Jakarta Sans`, `JetBrains Mono` in `src/app/layout.tsx`, `DESIGN.md` tokens + `@media print` rules in `src/styles/globals.css`, and security headers in `next.config.ts`.
2. **T2 — CV Data Contract (`feat/2-cv-schema`)**
   - TDD: Write tests for `cv-schema.ts` (validation of contact, experiences, education, organizations, skills, `id`/`en` locale, `harvard`/`modern-ats` photo rules) and default Indonesian starter fixtures.
3. **T3 — Deterministic ATS Scorer (`feat/3-ats-scorer`)**
   - TDD: Write `src/lib/ats-scorer.test.ts` covering completeness, quantifiable metrics regex, Indonesian & English action-verb checks, keyword matching, and photo warning logic; implement `src/lib/ats-scorer.ts`.
4. **T4 — Multi-Draft Store & IndexedDB Adapter (`feat/4-local-store`)**
   - TDD: Implement `src/store/indexeddb-storage.ts` (with fallback) and `src/store/cv-store.ts` supporting multi-draft CRUD, autosave, and `.json` backup export/import.
5. **T5 — OOXML DOCX Export (`feat/5-docx-export`)**
   - TDD: Implement `src/lib/docx-builder.ts` and `POST /api/export/docx` supporting both `harvard` and `modern-ats` (with validated embedded photo), plus negative payload tests.
6. **T6 — AI Co-Writer Endpoint (`feat/6-ai-rewrite`)**
   - TDD: Implement `src/lib/rate-limit.ts`, `src/lib/ai-fallback.ts`, and `POST /api/ai/rewrite` with Gemini integration, BYOK header support, and rate-limit/fallback tests.
7. **T7 — Editorial UI Primitives (`feat/7-ui-primitives`)**
   - Implement reusable `DESIGN.md` components (`Button`, `Input`, `Textarea`, `DossierCard`, `AtsBadge`, `AlertBanner`) enforcing `>= 44px` tap targets and WCAG 2.2 AA contrast.
8. **T8 — Print-Ready A4 Templates (`feat/8-cv-templates`)**
   - Build `A4SheetFrame` (`0px` corners), `HarvardAtsTemplate`, and `ModernAtsTemplate` with `id`/`en` section labels, `window.print` helper (`src/lib/export-pdf.ts`), and page-overflow indicator.
9. **T9 — Split-Pane CV Editor (`/buat-cv`) (`feat/9-cv-editor`)**
   - Build section editors, draft switcher, AI rewrite drawer (with optional BYOK settings), ATS telemetry panel, and responsive `45%/55%` desktop vs mobile bottom-bar switcher.
10. **T10 — Standalone ATS Checker (`/cek-ats`) (`feat/10-cek-ats`)**
    - Implement `src/lib/cv-text-extractor.ts` (`pdfjs-dist` + `mammoth`) and `/cek-ats` supporting IndexedDB draft selection, plain-text paste, and local PDF/DOCX upload.
11. **T11 — Indonesian Landing & Template Showcase (`/`, `/template-ats`) (`feat/11-marketing-routes`)**
    - Build editorial landing page `/` (zero paywall value proposition, live preview showcase, SEO metadata) and `/template-ats` preview & one-click "Gunakan Template" flow.
12. **T12 — E2E Verification & Launch Readiness (`test/12-e2e-and-qa`)**
    - Add Playwright E2E suite (desktop + mobile `390x844`), verify print isolation, run `verify_sdlc_readiness.py`, and finalize release checklist.
