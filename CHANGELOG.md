# Changelog

All notable changes to **AksaraCV** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.11.0](https://github.com/nawawwow/aksara-cv/compare/v1.10.0...v1.11.0) (2026-12-07)


### Added

* **api:** add upstash sliding-window rate limiting and usage metric tracking ([e8fff1e](https://github.com/nawawwow/aksara-cv/commit/e8fff1e0382430ca602c1ab13ffcb4f835d4d0cd))
* **observability:** add vercel analytics, speed insights, and redis metrics store ([33a7a6c](https://github.com/nawawwow/aksara-cv/commit/33a7a6cb1b741b63cf93b9fc48927aaa3f644b9b))
* portfolio launch observability, distributed rate limiting, and visual showcase ([0635c55](https://github.com/nawawwow/aksara-cv/commit/0635c553d73d3d56f4df8cbd34e16979cc7757e5))

## [Unreleased]

## [1.10.0] - 2026-12-02

### Added

- **A4 Page-Budget Headroom Indicator (`useA4Pagination`, `DocsHeaderBar`, `MobileNavDrawer`):** Surfaced real-time remaining A4 headroom (`remainingHeightPx`, `approxLinesRemaining`, `fillPercent`) via accessible tooltips and an inline `Sisa ~N brs` / `Penuh` readout inside the A4 page capsule (with a tight-margin warning highlight when remaining lines drop to `<= 5` at `>= 80%` fill) without affecting A4 document flow height.
- **Locale- & Mode-Aware AI Co-Writer (`POST /api/ai/rewrite`, `ai-fallback.ts`, `AiRewriteDrawer`) & Actionable ATS Diagnostics (`AtsTelemetryPanel`, `AtsDrawer`, `CvEditorWorkspace`):** Upgraded opt-in AI Co-Writer (`NEXT_PUBLIC_ENABLE_AI === "true"`) with `cvLocale` (`en` / `id`), `section`, and 4 rewrite modes (`balanced`, `concise_one_line` `<= 115` chars, `star_impact`, `keyword_align`), embedded `buildAtsRubricPromptBlock(cvLocale)`, and aligned `gemini-4-hydrogen` / `429` handling; connected ATS diagnostics gaps directly to AI Co-Writer and `/wawancara` (carrying the active target job description).
- **AI Interview Target Page Length & Selective Section Review (`AiInterviewStudio`, `POST /api/ai/interview`, `src/lib/ai-interview.ts`):** Added `1 Hal. A4` / `2 Hal. A4` length targeting reflected in finalization prompts and per-section checkboxes with live ATS score recalculation and `Baru`/`Diperbarui` indicators in Finalize Preview.
- **Post-Import Actionable ATS Handoff (`CvImportModal`, `CvEditorWorkspace`):** Added top actionable ATS warnings and 1-click post-import transitions (_Terapkan & Cek ATS_ and _Optimalkan di Wawancara AI_) in the import preview while preserving strict factual extraction, `ConfirmDialog` overwrite guards, and 1-step Undo.

### Changed

- **Deterministic ATS Scorer Accuracy (`src/lib/ats-scorer.ts`):** Expanded English and Indonesian verified action verbs, enforced leading action-verb detection (rejecting passive prefixes and mid-sentence false positives), stripped software/product version numbers (`React 19`, `Next.js 16`, `X-Plane 12`, `Win32`, `Zod v4`, `Web3`, `WCAG 2.2`) before impact metric matching, expanded JD filler stopwords, and extracted high-signal 2-word technical bigrams alongside single keywords.
- **Shared AI Route Guard & Gemini Client Utilities (`src/lib/ai-route-guard.ts`, `src/lib/gemini-client.ts`) & Interview Prompt Efficiency (`POST /api/ai/interview`):** Consolidated rate limiting, body-cap JSON parsing, abort timeouts, upstream `429`/`504`/`502` error classification, PII-free telemetry logging, and generation-aware Gemini config across all 5 `/api/ai/*` routes; moved static Full Career Coach instructions and ATS rubric into `systemInstruction` and compacted older interview turns gracefully on long transcripts.
- **Fuzzy Entity Deduplication & Page-Aware `EN ↔ ID` Translation (`src/lib/ai-interview.ts`, `src/lib/ai-translate.ts`, `POST /api/ai/translate`, `TranslateCvDialog`):** Normalized punctuation, legal prefixes/suffixes, and subtitles (`"PT Falah"` vs `"PT. Falah..."`, `"AksaraCV"` vs `"AksaraCV — ..."`) to prevent duplicate entries during interview merge, passed `currentPageCount` into translation prompts to preserve 1-page A4 conciseness (~±10% character budget), and normalized non-Latin glyphs safely during translation merge.

### Fixed

- **AI Interview Voice Defaults & Single-Call TTS Reliability (`POST /api/ai/tts`, `useInterviewTts`, `AiInterviewStudio`):** Switched `/wawancara` voice narration to **muted by default** (opt-in toggle, zero TTS requests until enabled), eliminated concurrent per-bubble `/api/ai/tts` bursts by unifying voice synthesis to 1 single request per assistant turn (cutting TTS RPM usage by ~60–67% with smooth character-proportional bubble reveal), added automatic server-side fallback to `gemini-3.8-flash-lite-tts` when `gemini-3.8-flash-tts` hits upstream `429`, and replaced the permanent session quota lock with a silent timed auto-recovering cooldown honoring `Retry-After`.
- **Vector PDF Non-Latin Unicode Glyph Preservation (`src/lib/pdf-text.ts`, `src/lib/pdf-builder.ts`):** Added `normalizePdfText` transliteration before PDF measurement and rendering (`↔` -> `/`, `→` -> `->`, `←` -> `<-`, `≥` -> `>=`, `≤` -> `<=`, `★` -> `*`, smart punctuation) so symbols outside `source-serif-4-latin-*.woff` are never silently dropped during PDF export (e.g., `"EN↔ID"` renders cleanly as `"EN/ID"` instead of `"ENID"`).

## [1.9.0] - 2026-12-02

### Added

- **Cross-Language CV Translation (`EN ↔ ID` via `TranslateCvDialog`, `POST /api/ai/translate`, `src/lib/ai-translate.ts`):** Added whole-document ATS-aware AI translation between English and Bahasa Indonesia triggered contextually from the `EN | ID` switcher on populated CVs (with an instant offline _Ubah Judul Seksi Saja_ alternative, while blank sheets switch immediately in 0 ms) and explicitly from the desktop `File` menu and `MobileNavDrawer` (also normalizing mixed-language CVs). Powered by structured Gemini JSON (`gemini-4-hydrogen`, `thinkingLevel: "LOW"`, `maxDuration = 60`, per-IP rate limiting, upstream `429` propagation, `AbortController` cancellation, zero fake local fallback) with verified ATS active verb injection from `ats-scorer.ts`, ID-locked deterministic merging preserving verbatim metrics, GPA, contact channels, company/institution names, and tech stacks, direct A4 canvas application, and a bottom-center success toast featuring a 1-step `Urungkan` Undo button (`Ctrl+Z`).

### Changed

- **Default CV Document Locale Set to English (`DEFAULT_CV_LOCALE`, `createEmptyCvDraft`, `useCvStore`, `DocsHeaderBar`, `MobileNavDrawer`):** Changed the default blank Pure Harvard CV sheet locale from `ID` to `EN` (English section headings such as _Professional Summary_, _Work Experience_, _Education_, and English inline placeholders) while keeping all application UI chrome in Bahasa Indonesia, ordered the locale toggle as `EN | ID`, and added a safe `v3 → v4` IndexedDB store migration that upgrades untouched blank sheets to `EN` without modifying `cvLocale` on existing populated user CVs.

## [1.8.0] - 2026-12-02

### Added

- **Segel Aksara Brand Identity System, Responsive `AksaraLogo`, PWA Icons & OpenGraph Social Card (`BRAND.md`, `AksaraLogo`, `AksaraMark`, `public/brand/`, `src/styles/brand/`):** Introduced AksaraCV's complete **Segel Aksara** (_Script Seal_) Nib-A monogram fused with the Harvard horizontal baseline rule across `<AksaraLogo size="responsive" />` (in `DocsHeaderBar`, zero overflow at `360px` mobile) and `<AksaraLogo size="sm" />` (in `MobileNavDrawer`), explicit `Plus Jakarta Sans` weight `800` & `JetBrains Mono` weight `600` loading, calibrated WCAG 2.2 AA `--color-emerald-on-dark` (`#24B47E`, `6.68:1` on `#111827`), standalone PWA manifest (`/site.webmanifest`, `192×192` & `512×512` icons, `180×180` Apple Touch Icon, vector `/icon.svg`), refreshed `1200×630` OpenGraph/Twitter social card showcasing **Wawancara AI** and **Impor PDF & DOCX**, W3C DTCG `tokens.json` + valid framework-free `brand-tokens.css`, and the 5-part [BRAND.md](./BRAND.md) Brand Book.

## [1.7.1] - 2026-12-02

### Fixed

- **Client-Side `/wawancara` StrictMode Auto-Start Race & Abort Cleanup (`AiInterviewStudio`, `POST /api/ai/interview`):** Fixed an infinite loading spinner triggered on client-side navigation from `/` → `/wawancara` under React 19 Strict Mode by attaching an `AbortController` and resetting `startedOnceRef` when cleanup interrupts an in-flight mount, while forwarding `request.signal` on `/api/ai/interview` and permissively sanitizing partially typed draft contact emails/URLs so mid-edit drafts never fail with `HTTP 400`.
- **AI Serverless Timeouts & Upstream `429` Quota Handling (`POST /api/ai/import-cv`, `/api/ai/interview`, `/api/ai/tts`, `useInterviewTts`):** Exported `maxDuration = 60` on all AI route handlers (raising `GEMINI_IMPORT_TIMEOUT_MS` to `55s`), propagated upstream Gemini `429` quota errors as `HTTP 429` with `upstreamStatus` telemetry logging instead of masking them as `502`, and added session-level TTS `429` cooldown backoff (while keeping TTS unmuted by default) so exhausted daily quotas fall back smoothly to text pacing without repeating failing TTS requests.
- **Responsive Header Layout (`360px` Mobile & `1024px` Laptop) & WCAG 2.2 AA Polish (`DocsHeaderBar`, `MobileNavDrawer`, `CvImportModal`, `ExportFilenameDialog`, `CvEditorWorkspace`, `useCanvasZoom`):** Eliminated `+11px` mobile horizontal overflow at `360×740`, prevented Tier 2 toolbar wrapping at `1024×768` (`114px` single row), added an accessible `sr-only` `<h1>` landmark on `/`, blocked background `Ctrl +/-/0` zoom shortcuts while any dialog is open, raised mobile modal/drawer interactive buttons to `44×44px`, unified ATS badge color thresholds (`>= 80` / `>= 60`) via shared `getAtsScoreVariant`, defined `--color-placeholder`, guarded dropzone `onDragLeave` child flicker, added `/wawancara` to `sitemap.ts`, retired unused `src/lib/cv-text-extractor.ts`, moved `pdfjs-dist` to `devDependencies`, and patched the `cross-spawn` dev advisory.

## [1.7.0] - 2026-12-02

### Added

- **AI-Powered PDF & DOCX CV Import (`CvImportModal` & `POST /api/ai/import-cv`):** Added direct **Impor CV** triggers in the Tier 2 desktop toolbar (icon-only at `md` tablet width to preserve single-row alignment, labeled at `lg+`), desktop `File` menu, and `MobileNavDrawer` (`44px` touch target) opening an accessible drag-and-drop modal (`useDialogA11y`, `4 MB` limit for Vercel Serverless compatibility). PDFs are parsed natively via multimodal `gemini-4-hydrogen` `inlineData` (supporting 1-column, 2-column Canva, and scanned PDFs) and DOCX files are extracted server-side via `mammoth` into a validated Pure Harvard `CvDocument` with auto-detected `ID`/`EN` locale, live deterministic `Estimasi Skor ATS` preview, automatic hiding of empty optional sections, `ConfirmDialog` overwrite guard, and 1-step Undo (`Ctrl+Z`).

## [1.6.1] - 2026-12-01

### Changed

- **Centered Bubble-Free Loading Indicators on `/wawancara` (`AiInterviewStudio`):** Centered all spinner status indicators (_Menyiapkan obrolan wawancara CV..._, _Sedang menyimak..._, and _Menyusun ringkasan profil CV kamu..._) directly in the editorial chat canvas without chat-bubble borders, backgrounds, or shadows.

## [1.6.0] - 2026-12-01

### Added

- **Gemini 3.8 Flash Voice TTS & Token-Saving Hard-Disconnect Mute on `/wawancara` (`POST /api/ai/tts`, `useInterviewTts`, `AiInterviewStudio`):** Added synchronized per-bubble Indonesian voice narration powered by `gemini-3.8-flash-tts` via the Gemini Interactions API (`store: false`, studio voice `Sulafat`, overridable via `AI_TTS_MODEL_NAME` / `AI_TTS_VOICE`, per-IP sliding-window rate limiting, and strict `media-src 'self' blob:` CSP) with fast-start parallel per-turn prefetching (starts Bubble 1 immediately while Bubbles 2–3 synthesize in parallel for near-zero inter-bubble delay, unlocking and auto-focusing the composer on the final bubble) and a single minimalist header Mute toggle (`localStorage`-persisted) that hard-disconnects the TTS service via a shared `AbortController` (zero TTS token spend when muted).
- **Full Career Coach Deep Probing, ATS Rubric Intelligence & Finalize ATS Preview (`/wawancara`, `POST /api/ai/interview`, `src/lib/ats-scorer.ts`):** Upgraded the AI interviewer into an intensive Full Career Coach with per-entry `topicKey` tracking (`MAX_PROBES_PER_TOPIC = 5` per experience/project/organization, `120`-message session cap, explicit 6-stage exit checklists including mandatory contact collection & organization achievement probing, optional Target Job Description matching, `MEDIUM` thinking precision on `finalize`, embedded deterministic `ats-scorer.ts` rubric + verified active verbs, enriched strong technical active verbs in `ats-scorer.ts`, and a live `Estimasi Skor ATS` preview card on `Draf CV Siap Diterapkan`).

## [1.5.0] - 2026-12-01

### Changed

- **Hover-Expand `Wawancara AI` FAB (`InterviewFab`):** Compacted the bottom-right `Wawancara AI` button into a `44×44px` icon circle at rest that smoothly expands leftward via CSS Grid (`0fr` → `1fr`) + opacity fade to reveal the `"Wawancara AI"` label on hover or keyboard `focus-visible` (respecting `prefers-reduced-motion`).

### Fixed

- **Spurious Scrollbar on Single-Line `/wawancara` Chat Composer (`AiInterviewStudio`):** Included `border-box` vertical border thickness (`offsetHeight - clientHeight`) in auto-resize calculation, tuned single-line padding (`py-[9px]` = exact `44px`), and kept `overflow-y: hidden` until content actually exceeds the `160px` max height.
- **Tablet `768px` Tier 2 Ribbon Wrap & Exact `44×44px` FAB Geometry (`DocsHeaderBar`, `InterviewFab`):** Compacted `md`-breakpoint Tier 2 spacing and hid secondary badge labels below `lg` so the Google Docs toolbar remains a crisp single row on `768px` tablets (`114px` total header height instead of wrapping to `158px`), and adjusted `InterviewFab` horizontal padding to `px-[13px]` for an exact `44×44px` circle at rest.

## [1.4.0] - 2026-12-01

### Added

- **Distraction-Free AI CV Interview Mode (`/wawancara` & `POST /api/ai/interview`):** Dedicated full-viewport conversational interview page without editor navigation chrome (only an ultra-thin `← Kembali` + stage indicator strip with `44px` mobile reset button, centered grouped multi-bubble chat viewport with staggered typing indicators and automatic composer focus restoration, and focused reply composer with contextual `Lewati` / `Lanjut topik lain` & `Selesai & Susun CV` actions). Powered by server-side Google Gemini (`gemini-4-hydrogen` default with generation-aware `thinkingConfig` via `GEMINI_API_KEY`, OARS career-consultant persona with single-barreled micro-questions, adaptive probing & Metrics Matrix capped at 2 probes per topic, 60-message session capacity, per-IP rate limiting, strict anti-hallucination prompting, required full-patch structured extraction, and honest inline retry errors with zero fake fallback), supporting both building a CV from scratch and enriching an existing CV with `sessionStorage` continuity and a final review card applying a non-destructive merge reversible via Undo (`Ctrl+Z`).
- **Bottom-Right `Wawancara AI` Editorial FAB:** Replaced the main editor's bottom-right floating zoom slot with a calm editorial `Wawancara AI` pill button linking directly to `/wawancara`.

### Changed

- **Relocated Main-Editor Zoom Controls:** Moved desktop A4 canvas zoom into the Tier 2 Google Docs toolbar (`DocsHeaderBar`) as a compact `100% ▾` dropdown (stepper, presets `50%–150%`, and `Pas Layar`) and moved mobile zoom controls into `MobileNavDrawer` (`44px` touch targets), while keeping `SamplePreviewModal`'s independent floating `ZoomControls` intact and raising mobile `ErrorToast` clearance to `bottom-20`.

## [1.3.0] - 2026-12-01

### Added

- **Google Docs-Style Collapsible Navbar (`DocsHeaderBar`):** Added a desktop minimize/expand chevron toggle (`^`/`v`) at the far right of the Tier 2 tool ribbon (plus `Ctrl+Shift+F` shortcut and `localStorage` persistence) to collapse the taller Tier 1 brand bar and maximize vertical A4 canvas space, while also adding direct _Unduh PDF_ / _Unduh DOCX_ items inside the **File** menu for quick access in compact mode.

## [1.2.1] - 2026-12-01

### Fixed

- **1:1 Pure Harvard DOCX vs. Editor Preview Parity (`src/lib/docx-builder.ts`):** Aligned A4 margins (`14mm × 15mm`), typography scale, calibrated `AT_LEAST` line heights, pure monochrome `#000000` ink, flush-right entry metadata via table-free OOXML right tab stops, clickable contact `ExternalHyperlink`s (`tel:`, `mailto:`, `https:`), compact `ml-4` bullet hanging indentation, keep-with-next pagination (`keepNext`/`keepLines`) preventing orphaned headings in Word, always-rendered non-collapsing header bottom rule, `IPK · period` Education ordering, multiline summary line breaks, and removal of the extra trailing period on Skills.

## [1.2.0] - 2026-12-01

### Added

- **Direct Vector PDF Download (`POST /api/export/pdf`):** Clicking _Unduh PDF_ now generates and downloads an ATS-compliant, selectable-text Pure Harvard A4 `.pdf` directly (with embedded `Source Serif 4` fonts, clickable contact links, and custom filename support) without opening the browser's Print dialog.

### Fixed

- **1:1 Editor Canvas vs. PDF Visual & Pagination Parity:** Replaced fixed `ch`-width and single-line clipped inputs on the A4 editor sheet with glyph-accurate mirror-span auto-sizing (`InlineAutoWidthInput`) and auto-wrapping fields (`InlineTextarea singleLineWrap`), aligned `line-height`/`gap`/`px-0` typography and `IPK:`/`GPA:` Education formatting, synchronized bullet-level page-break rules across the editor, `@media print`, and direct PDF builder, omitted phantom empty Education bullets, fixed dangling `·` separators on wrapped contact lines, and removed the extra trailing period on Skills.

## [1.1.0] - 2026-12-01

### Added

- **Undo / Redo History & Keyboard Shortcuts:** In-memory undo/redo stack (up to 50 snapshots, `600ms` typing coalescing within the same field, and immediate snapshots for structural edits, sample loads, JSON imports, and sheet resets) accessible via Google Docs-style toolbar buttons, `MobileNavDrawer` touch controls, and guarded `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` (`Cmd` on macOS) shortcuts that never leak into open modals or drawers.
- **Customizable CV Section Ordering (`sectionOrder`):** Reorder all 7 Pure Harvard CV sections via accessible `↑` / `↓` controls and a one-click _Reset Urutan Default_ button inside both the desktop `Seksi` menu and `MobileNavDrawer`, synchronized 1:1 across the live multi-page A4 editor canvas, `@media print` vector mirror, `SamplePreviewModal`, and OOXML `.docx` export.
- **Export Filename Prompt (`ExportFilenameDialog`):** Accessible filename dialog prefilled from the candidate's name (with automatic sanitization and extension suffix preview) before saving PDF, DOCX, or JSON backup files.

### Changed

- **Focused Single-Document Mode:** Simplified the free workspace from multi-draft management into a single active local-first CV document (preserving seamless v2-to-v3 IndexedDB migration of the user's active draft), replacing the `Draf (N)` menu and header document title input with a compact **File** menu (`Ekspor Cadangan JSON`, `Impor Cadangan JSON`, `Kosongkan Lembar Ini`) and guarding sample/import overwrites on populated sheets with `ConfirmDialog` plus Undo recovery.

## [1.0.0] - 2026-11-23

### Added

- **Google Docs-Style Pure Harvard Inline Editor (`/`):** Direct WYSIWYG editing on a centered Pure Harvard A4 sheet (`Source Serif 4`, sharp `0px` corners, monochrome hierarchy, zero photo boxes) with guided Indonesian/English placeholders and 7 toggleable ATS-safe sections.
- **Actual-Fit Multi-Page A4 Canvas & Floating Zoom Controls:** Physical `794×1123px` A4 paper layout with live zoom-invariant multi-page pagination (`1 Hal. A4`, `2 Hal. A4`), `Math.floor`-bounded Fit-to-Width scaling on narrow/mobile screens, floating bottom-right zoom pill (`50%`–`150%`, `Pas Layar`), and keyboard shortcuts (`Ctrl +`, `Ctrl -`, `Ctrl 0`).
- **Compact Mobile Studio & Slide-Over Drawer:** Single-row `56px` mobile top bar with `44px` thumb-friendly touch targets, left slide-over `MobileNavDrawer` for secondary tools, compact `Unduh ▾` menu, and inverse-scaled floating entry controls (`>= 24px` visually even at `45%` mobile zoom).
- **Read-Only Indonesian Sample Preview Modal:** Browse three curated Indonesian Harvard CV profiles (_Software Engineer_, _Fresh Graduate Manajemen_, _Admin Operasional & Logistik_) in actual-fit A4 preview with desktop tabs, compact `56px` mobile dropdown switcher, and independent modal zoom before confirming creation of a new draft.
- **Free Vector PDF & OOXML DOCX Export:** Watermark-free `@media print` vector PDF rendering via a semantic print mirror (`#aksara-a4-print-sheet`) and ATS-clean Pure Harvard `.docx` generation via `POST /api/export/docx` with automatic omission of blank placeholder fields.
- **Slide-Over ATS Diagnostics & Job Description Matcher:** Real-time deterministic ATS score (`0–100`), action-verb/metrics feedback, and matched vs. missing keyword analysis against a pasted target job description.
- **Local-First Multi-Draft Persistence:** Automatic IndexedDB storage (with `localStorage` and memory fallbacks), legacy draft normalization, draft duplication/switching, and 1-click `.json` backup export/import with zero account sign-up required.
- **Accessible Guardrails & Transient Feedback:** Focus-trapped modals and drawers (`useDialogA11y` with initial focus, `Tab` trap, focus restoration, and body scroll lock), `ConfirmDialog` confirmation gate for irreversible document clears/deletions, and a bottom-center `ErrorToast` (`4s` auto-dismiss, pauses on hover/focus) that auto-focuses `Nama Lengkap` when exporting without a name.
- **Editorial SVG Favicon & Full Documentation Suite:** Dedicated `src/app/icon.svg`, updated `DESIGN.md`, `AGENTS.md`, `CONTRIBUTING.md`, and `ADR-0005`.

### Changed

- Consolidated legacy routes (`/buat-cv`, `/template-ats`, `/cek-ats`) into permanent redirects to the direct inline editor at `/`.
- Standardized on the single-column Pure Harvard ATS layout, retiring split-pane forms and decorative multi-column/photo templates.
- Held the AI Co-Writer feature as opt-in (`NEXT_PUBLIC_ENABLE_AI=true`, disabled by default in `v1.0.0`) while updating the default Gemini model to `gemini-2.5-flash` and requiring explicit submission for BYOK API keys.
- Upgraded inline A4 placeholder contrast from `#9ca3af` to `#6b7280` (`4.83:1`) to satisfy WCAG 2.2 Level AA, and aligned inline `Pendidikan` field sizing (`degree`, `gpa`, `period`) to match the printed output 1:1.

### Fixed

- Resolved Next.js 16 dev hydration failures on LAN IPs and loopback (`127.0.0.1`) by auto-registering `localhost`, `127.0.0.1`, and active IPv4 network interfaces in `allowedDevOrigins`.
- Eliminated the `1px` horizontal scrollbar in `SamplePreviewModal` Fit-to-Width mode on `390px` mobile screens by rounding fit scale down via `Math.floor`.
- Fixed keyboard shortcut leakage where `Ctrl +/-` zoomed the background editor behind an open modal and `Escape` closed both a zoom popover and its enclosing modal simultaneously.
- Fixed draft title editing so users can clear the title input freely during typing (restoring the `"CV Harvard"` default only on blur).
- Fixed the first-click `+ Tambah` bug on an empty _Sertifikasi & Lisensi_ section and deferred `URL.revokeObjectURL` after download clicks for Safari iOS/Firefox reliability.
- Eliminated the BYOK input fetch storm in `AiRewriteDrawer` and added graceful local fallback when a server-configured Gemini key fails upstream.

### Security

- Configured strict security headers (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and production `Strict-Transport-Security`) while disabling `X-Powered-By`.
- Hardened `POST /api/export/docx` with per-IP rate limiting (`30 req/min`), 512 KB payload cap, safe URL scheme sanitization, localized Indonesian Zod error responses, and `try/catch` error isolation.
- Hardened `POST /api/ai/rewrite` with opt-in gating (`403` when disabled), XML prompt delimiter escaping, 8 KB body limit, and sliding-window IP/global burst rate limiting.

[Unreleased]: https://github.com/nawawwow/aksara-cv/compare/v1.10.0...HEAD
[1.10.0]: https://github.com/nawawwow/aksara-cv/compare/v1.9.0...v1.10.0
[1.9.0]: https://github.com/nawawwow/aksara-cv/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/nawawwow/aksara-cv/compare/v1.7.1...v1.8.0
[1.7.1]: https://github.com/nawawwow/aksara-cv/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/nawawwow/aksara-cv/compare/v1.6.1...v1.7.0
[1.6.1]: https://github.com/nawawwow/aksara-cv/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/nawawwow/aksara-cv/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/nawawwow/aksara-cv/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/nawawwow/aksara-cv/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/nawawwow/aksara-cv/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/nawawwow/aksara-cv/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/nawawwow/aksara-cv/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/nawawwow/aksara-cv/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/nawawwow/aksara-cv/releases/tag/v1.0.0
