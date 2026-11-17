# PRD: AksaraCV MVP v1.0

- **Status**: Approved
- **Author**: Engineering & Product Lead
- **Date**: 2026-11-17
- **Target Release**: v1.0.0 (MVP)
- **Design Spec**: [DESIGN.md](../../DESIGN.md)
- **Project Overview**: [README.md](../../README.md)

---

## 1. Executive Summary & Problem Space

Indonesian job seekers face two persistent barriers in existing CV builder tools:
1. **Surprise Paywalls:** Users invest 30–60 minutes drafting a CV, only to be blocked by a subscription modal or watermarked export when downloading PDF/DOCX.
2. **ATS Parser Failures:** Decorative multi-column, table-heavy, or rasterized templates fail automated Applicant Tracking System (ATS) text extraction.
3. **Language Friction:** Most ATS-compliant builders default to English labels, English action-verb hints, and US-centric norms rather than natural **Bahasa Indonesia** (`id-ID`) workflows.

**AksaraCV** solves these by delivering a zero-paywall, privacy-first, mobile-friendly Indonesian CV studio built with Next.js App Router, aligned with the editorial visual standard in `DESIGN.md`.

---

## 2. Personas & Use Cases

- **Primary Persona — Fresh Graduate & Mid-Level Indonesian Job Seeker (Mobile & Desktop):**
  - Needs a free, clean Harvard/ATS CV without login friction, written in natural Bahasa Indonesia (or English for multinational roles), with instant PDF/DOCX export and real-time guidance on quantifying achievements.
- **Secondary Persona — Active Applicant Checking an Existing CV (`/cek-ats`):**
  - Arrives via search to validate an existing PDF/DOCX CV or pasted resume against a target job description, identify missing keywords, and optionally import or recreate a clean ATS version.

---

## 3. Scope Boundaries

### In-Scope (MVP v1.0 Goals)
- [x] **4 Core App Router Pages:** `/` (Indonesian editorial landing page), `/buat-cv` (split-pane CV builder), `/template-ats` (template showcase & switcher), `/cek-ats` (standalone ATS checker).
- [x] **2 ATS-Compliant Templates:** `Harvard ATS` (strictly single-column, zero photo) and `Modern ATS` (clean ATS-safe single-column hierarchy with optional profile photo).
- [x] **100% Indonesian UI + Bilingual CV Section Toggle:** All navigation, labels, diagnostics, and tooltips in Bahasa Indonesia; CV document section headings support `id` (Bahasa Indonesia) or `en` (English) toggle.
- [x] **Client-Side Multi-Draft Persistence:** Zustand state backed by IndexedDB with automatic draft saving, draft switching/duplication/deletion, and JSON backup export/import.
- [x] **Watermark-Free ATS-Parseable Exports:** Vector-text A4 PDF export via `@media print` CSS and genuine `.docx` OOXML export via `POST /api/export/docx`.
- [x] **Deterministic ATS Scorer & Standalone Checker:** Real-time `0–100` scoring (`evaluateAtsScore`) plus `/cek-ats` supporting 3 input modes (saved IndexedDB draft, pasted CV text, or client-side parsed `.pdf`/`.docx` upload).
- [x] **Indonesian AI Co-Writer:** `POST /api/ai/rewrite` powered by Gemini (`gemini-3.8-flash`), protected by per-IP rate limiting, Zod validation, graceful local fallback when unconfigured, and optional user-supplied BYOK key in the browser.

### Out-of-Scope (Non-Goals for v1.0)
- User authentication, accounts, or cloud database storage of user CVs.
- Paid plans, paywalls, watermarks, or checkout flows.
- Multi-column decorative graphic templates, Canva-style drag-and-drop shapes, or rasterized image PDFs (`html2canvas`).
- Server-side storage or retention of uploaded PDF/DOCX files or profile photos.

---

## 4. Functional Requirements (MoSCoW)

### Must Have
- **REQ-01 (Editorial UI & Design System):** All UI surfaces MUST adhere to `DESIGN.md` tokens (`#FAF9F6` neutral desk, `#0D6E4F` Deep Emerald primary CTA, `#111827` Ink Charcoal, `0px` A4 preview corners, `>= 44px` touch targets, `Instrument Serif` + `Plus Jakarta Sans` + `JetBrains Mono` with `tabular-nums` for ATS metrics).
- **REQ-02 (Split-Pane & Mobile Editor):** `/buat-cv` MUST render a `45% / 55%` desktop split-pane (`>= 1024px`) and a single-column mobile layout (`< 1024px`) with a persistent bottom action bar (`>= 44px` tap targets) switching between **Edit** and **Preview PDF** without horizontal scrolling.
- **REQ-03 (Structured CV Schema):** `cv-schema.ts` MUST validate contact info, headline, summary, work experiences, education, organizations/projects, skills, certifications, template selection (`harvard` | `modern-ats`), CV heading language (`id` | `en`), and optional photo (allowed only in `modern-ats`).
- **REQ-04 (Multi-Draft IndexedDB Store):** Users MUST be able to create, rename, duplicate, switch, delete, and autosave multiple CV drafts locally in IndexedDB, and export/import drafts as `.json`.
- **REQ-05 (ATS-Parseable PDF & DOCX Export):** Exporting PDF MUST use `@media print` (`@page { size: A4 }`) producing selectable vector text without UI chrome. `POST /api/export/docx` MUST return a valid `.docx` buffer free of floating text boxes or layout tables that break ATS parsers.
- **REQ-06 (Deterministic ATS Scorer):** `evaluateAtsScore(cvDraft, jobDescription)` MUST compute a deterministic `0–100` score, `matchedKeywords`, `missingKeywords`, and actionable Indonesian `warnings` (e.g., missing quantifiable metrics, passive verbs, short summary, photo warning when applicable).
- **REQ-07 (Standalone `/cek-ats` 3-Mode Input):** `/cek-ats` MUST evaluate ATS compatibility from (a) an existing IndexedDB draft, (b) pasted plain-text CV + job description, or (c) a locally uploaded `.pdf` or `.docx` file parsed entirely client-side.
- **REQ-08 (Protected AI Co-Writer):** `POST /api/ai/rewrite` MUST validate `{ role, rawText }`, apply per-IP sliding-window rate limiting, support optional `x-gemini-api-key` BYOK override, and fall back gracefully with Indonesian rule-based phrasing tips if no API key is available.

### Should Have
- **REQ-09 (Starter Sample CVs):** First-time users SHOULD be able to load realistic Indonesian sample drafts (e.g., *Fresh Graduate*, *Software Engineer*, *Admin Operasional*) in one click.
- **REQ-10 (Page Break & Density Indicator):** The live A4 preview SHOULD warn the user when CV content overflows onto 2+ pages so they can trim or tighten bullets.

### Could Have
- **REQ-11 (Indonesian Action-Verb Library):** Inline quick-insert chips of strong Indonesian active verbs (*Memimpin*, *Mengoptimalkan*, *Meningkatkan*, *Merancang*) inside the experience bullet editor.

### Won't Have (v1.0)
- **REQ-12:** Cloud sync, shareable public CV URLs, or cover-letter generator.

---

## 5. Acceptance Criteria (Gherkin Scenarios)

```gherkin
Feature: Zero-Paywall CV Creation and ATS Export

Scenario: Create and autosave a Harvard ATS CV on mobile and desktop
  Given a job seeker opens "/buat-cv" for the first time
  When they fill in their full name, headline, experience bullet, and skills
  Then the live A4 preview updates immediately with 0px sharp paper corners
  And the draft is persisted in IndexedDB across browser reloads
  And on viewports below 1024px a persistent bottom bar switches between Edit and Preview PDF

Scenario: Toggle CV template language and profile photo rules
  Given the user is editing a CV in "/buat-cv"
  When they switch the CV heading language from "id" to "en"
  Then template section headers update from "Pengalaman Kerja" to "Work Experience" while app UI copy remains in Bahasa Indonesia
  And when template "harvard" is active, no profile photo is rendered on the A4 sheet

Scenario: Export watermark-free PDF and DOCX
  Given a valid CV draft in "/buat-cv"
  When the user triggers PDF export
  Then browser print preview opens with an A4 page containing selectable vector text and zero editor chrome
  When the user triggers DOCX export via "POST /api/export/docx"
  Then the server returns HTTP 200 with Content-Type "application/vnd.openxmlformats-officedocument.wordprocessingml.document" and zero watermarks

Scenario: Evaluate ATS score on /cek-ats via 3 input modes
  Given a visitor opens "/cek-ats"
  When they provide a CV (via IndexedDB draft, pasted text, or local PDF/DOCX file) and a target job description
  Then text extraction executes locally in the browser without uploading the file to any server
  And the page displays a deterministic 0-100 ATS score in tabular-nums monospace alongside matched and missing keywords

Scenario: AI Co-Writer rate limit and graceful fallback
  Given a user requests bullet rewriting at "POST /api/ai/rewrite"
  When GEMINI_API_KEY is not configured and no BYOK header is sent
  Then the API returns HTTP 200 with deterministic Indonesian phrasing suggestions and fallback metadata (or clear non-blocking UI notice)
  When an IP exceeds the configured rate limit
  Then the API returns HTTP 429 with a Retry-After header and an Indonesian error message
```

---

## 6. Non-Functional Requirements (NFRs)

- **Performance:**
  - Live A4 preview keystroke-to-paint latency `< 50ms` (client-side pure React rendering).
  - `evaluateAtsScore` execution `< 15ms` for standard 1–2 page CVs.
  - `POST /api/export/docx` p95 response time `< 500ms`.
- **Privacy & Security:**
  - Zero server persistence of user CV data, uploaded PDF/DOCX files, or profile photos.
  - Strict Zod schema validation on all API boundaries with payload size caps (`<= 512KB` for DOCX export, `<= 4KB` for AI rewrite, `<= 2MB` local photo validation).
  - Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Content-Security-Policy`) configured in `next.config.ts`.
- **Accessibility & SEO:**
  - WCAG 2.2 Level AA contrast (`>= 4.5:1`) and minimum `44x44px` interactive targets.
  - Semantic Indonesian metadata (`lang="id"`, OpenGraph, JSON-LD / sitemap / robots) on public routes.
