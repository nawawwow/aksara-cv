# AksaraCV Brand Guidelines ("Segel Aksara")

> **Canonical Brand Book for AksaraCV** — Strategic positioning, verbal identity, the **Segel Aksara** visual mark system, WCAG 2.2 AA color architecture, typography, digital touchpoints, and asset governance.
>
> Companion specifications: [DESIGN.md](./DESIGN.md) (normative UI system & A4 canvas invariants), [src/styles/brand/tokens.json](./src/styles/brand/tokens.json) (W3C DTCG tokens), and [src/styles/brand/brand-tokens.css](./src/styles/brand/brand-tokens.css) (CSS custom properties).

---

## Part 1 — Strategic Platform

### Brand Foundation

- **Brand Name:** **AksaraCV** (_Aksara_ = heritage Indonesian script/letterform evoking craft, clarity, and authorship; _CV_ = unambiguous functional outcome).
- **Purpose (Why We Exist):** No job seeker should spend an hour writing their career story only to be ambushed by a surprise PDF paywall or silently rejected by an ATS parser because a template prioritized pastel sidebars over machine-readable prose.
- **Vision:** Make honest, recruiter-ready Pure Harvard career documentation the default standard for Indonesian and international job seekers — open, local-first, and free from dark patterns.
- **Mission:** Deliver a distraction-free, Google Docs-style A4 CV studio where anyone can write directly on actual-fit paper, refine achievements through voice-guided AI career coaching, or migrate legacy PDF/DOCX resumes and export 1:1 ATS-safe PDF and DOCX files with zero watermarks and zero login walls.

### Core Values (Behavioral Commitments)

1. **Honest Over Flashy** — We show the real Pure Harvard sheet and real deterministic ATS diagnostics; we never fabricate fake "99% hired!" badges, decorative sidebars, or hidden subscription gates.
2. **Craft Over Clutter** — Every pixel in the chrome serves the A4 sheet. Controls float silently out of flow (`0px` layout shift) and recede when you write, leaving archival paper and crisp ink in command.
3. **Private Over Extractive** — Career data lives locally in the user's own browser (`IndexedDB`) with one-click JSON backup; AI features (`/wawancara` and `Impor CV`) process statelessly without forcing account sign-ups.
4. **Accessible Over Exclusive** — From `360px` Android screens to desktop monitors, every control satisfies WCAG 2.2 AA contrast, keyboard focus trapping, and comfortable mobile ergonomics.

### Radical Differentiation — Neumeier Onliness Statement

| Clause    | Statement                                                                                                                                                                                                             |
| :-------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **WHAT**  | **AksaraCV** is the **ONLY** Google Docs-style Pure Harvard ATS CV studio                                                                                                                                             |
| **HOW**   | that pairs a fixed 1:1 physical A4 inline canvas (`794×1123px`), voice-guided Indonesian AI career coaching (`/wawancara`), and multimodal PDF/DOCX import with direct, zero-watermark vector PDF & OOXML DOCX export |
| **WHO**   | for Indonesian students, fresh graduates, career switchers, and experienced professionals applying locally and globally                                                                                               |
| **WHERE** | on mobile phones and desktop browsers — local-first, with no account required                                                                                                                                         |
| **WHY**   | because job seekers deserve honest, recruiter-proven career documents without surprise paywalls or ATS-breaking Canva templates                                                                                       |
| **WHEN**  | in an era where automated ATS filters and paywalled SaaS resume builders turn job hunting into a frustrating tax on applicants.                                                                                       |

### Points of Parity (POPs) vs. Points of Difference (PODs)

- **Points of Parity (Table Stakes):** Clean PDF & DOCX downloads, responsive web editing, Indonesian & English CV header locales, section ordering, and undo/redo history.
- **Points of Difference (Unfair Advantages):**
  1. **Zero Paywall, Zero Watermark, Zero Login:** 100% open-source (`AGPLv3`) and local-first; users own their drafts in IndexedDB and export freely on the very first visit.
  2. **Strict 1:1 A4 Print Parity:** What you type on `#aksara-a4-editor-sheet` matches the downloaded vector PDF (`POST /api/export/pdf`), `@media print`, and Pure Harvard OOXML `.docx` (`POST /api/export/docx`) down to typography and page breaks.
  3. **Full Career Coach AI Interview & Multimodal Import:** Guided Indonesian voice interview (`/wawancara`) using STAR/CAR probing + real deterministic `ats-scorer.ts` rubric, plus one-step migration from legacy 2-column or scanned PDFs/DOCX (`Impor CV`) with zero fake local fallbacks.

### Brand Archetype

- **Primary Archetype — The Sage (70%):** Objective, calm, structured, and evidence-led. Explains _why_ an ATS score is `86/100` or why a bullet needs a measurable metric instead of issuing vague encouragement.
- **Secondary Archetype — The Craftsman / Creator (30%):** Obsessed with editorial typography, archival paper proportions, sharp `0px` print edges, and tactile calm modeled on a Harvard Career Office broadsheet studio.
- **Shadow Guardrails (What We Explicitly Reject):**
  - _Never_ become an arrogant, overly academic gatekeeper (avoid stiff bureaucratic jargon or condescending scolding when a CV score is low).
  - _Never_ drift into a hyperactive SaaS growth-hacker (zero confetti explosions, zero urgency countdown timers, zero fake "Pro" crown locks).

---

## Part 2 — Verbal Identity

### Language Policy

- **User-Facing Surfaces (UI, Metadata, Social, Errors):** Natural, warm, direct **Bahasa Indonesia** (_kamu_ in conversational coaching on `/wawancara`; neutral-polite _Anda_ or clean imperative verbs in editor controls, modals, and marketing copy).
- **Technical Artifacts (Code, Architecture Docs, Commits, Brand Spec):** Crisp **English** with verbatim Bahasa Indonesia examples preserved where user-facing copy is defined.

### Voice Blueprint (4 Core Attributes — _This, Not That_)

| Attribute                   | This (Do)                                                             | Not That (Don't)                                          |
| :-------------------------- | :-------------------------------------------------------------------- | :-------------------------------------------------------- |
| **Calm & Grounded**         | _"Tulis langsung di lembar A4, unduh gratis kapan saja."_             | _"BUAT CV SUPER VIRAL DALAM 30 DETIK SEKARANG JUGA!!"_    |
| **Transparent & Honest**    | _"Skor ATS 74/100 — tambahkan angka dampak pada 2 poin pengalaman."_  | _"Skor kamu hampir sempurna! Upgrade untuk rahasia HRD!"_ |
| **Structured & Concise**    | _"Unduh PDF"_, _"Impor CV"_, _"Kosongkan Lembar Ini"_                 | _"Mulai Transformasi Karier Profesionalmu Hari Ini"_      |
| **Respectful & Empowering** | _"Ceritakan pencapaian paling berkesan di posisi ini — santai saja."_ | _"Kesalahan fatal terdeteksi pada profil Anda!"_          |

### Tone Modulation Matrix

| Context                                                 | Emotional State                                             | Tone Shift                                   | Authentic Bahasa Indonesia Example                                                                                                                                                                                      |
| :------------------------------------------------------ | :---------------------------------------------------------- | :------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Top-of-Funnel / Social / OG**                         | Skeptical of "free" builders that hide paywalls at checkout | Direct, confident, anti-paywall proof        | _"Editor CV Harvard ATS Gratis Tanpa Paywall. Tulis langsung di lembar A4 bergaya Google Docs — gratis unduh PDF & DOCX tanpa watermark."_                                                                              |
| **Onboarding & Inline Placeholders**                    | Focused, slightly unsure what recruiters expect             | Quietly instructive, low-friction            | _"Nama Lengkap"_, _"Ringkasan profesional singkat (2–3 kalimat)..."_, _"Ceritakan pencapaian dengan angka dampak..."_                                                                                                   |
| **Everyday Editor UI & Modals**                         | Task-driven, editing or importing a document                | Ultra-crisp, zero-fluff imperative           | _"Terapkan ke Lembar A4"_, _"Simpan Cadangan JSON"_, _"Menyusun pratinjau CV dari dokumen..."_                                                                                                                          |
| **High-Stress (Errors, Rate Limit, Destructive Reset)** | Anxious about losing work or hitting an AI quota            | Calm, clear cause + immediate safe next step | _"Kuota sementara tercapai. Coba lagi sebentar lagi — draf CV di lembar editor tetap aman tersimpan di browser Anda."_ / _"Yakin ingin mengosongkan lembar ini? Perubahan masih bisa dibatalkan dengan Undo (Ctrl+Z)."_ |

### 3-Tier Messaging Architecture

- **Primary Tagline (<= 7 words):**
  > **Tulis sekali, lolos ATS, tanpa paywall.**
- **Core Value Proposition (1 sentence):**
  > _Editor CV Harvard A4 bergaya Google Docs berbahasa Indonesia dengan Wawancara AI bersuara, impor PDF/DOCX otomatis, skor ATS deterministik di browser, serta unduh PDF & DOCX gratis tanpa watermark._
- **30-Second Elevator Pitch:**
  > _Kebanyakan pembuat CV menjebak pelamar dengan template warna-warni yang gagal dibaca mesin ATS, lalu meminta bayaran tepat sebelum tombol unduh ditekan. AksaraCV membalikkan keduanya: buka langsung lembar A4 standar Harvard yang rapi 1:1 dengan hasil cetak, susun sendiri, ubah dari PDF/DOCX lama, atau ngobrol lewat Wawancara AI — lalu unduh PDF dan DOCX bersih secara gratis tanpa login._

### Messaging Pillars & Reasons to Believe (RTBs)

1. **Pillar 1 — Direct 1:1 Pure Harvard A4 Craft**
   - _Claim:_ Edit directly on the real A4 page recruiters read — zero blind sidebar forms.
   - _RTBs:_ Fixed `794×1123px` canvas with `Source Serif 4`, zero HTML `<table>` layouts, live multi-page A4 pagination, and direct vector PDF (`POST /api/export/pdf`) + OOXML DOCX (`POST /api/export/docx`) parity.
2. **Pillar 2 — Honest AI Career Coach & Instant Migration**
   - _Claim:_ Turn raw stories or messy old resumes into quantified Harvard bullets in minutes.
   - _RTBs:_ Distraction-free `/wawancara` Full Career Coach (STAR/CAR probing + `Sulafat` Indonesian voice narration with zero-token hard-disconnect mute) and multimodal `Impor CV` supporting single-column, 2-column Canva, and scanned PDF/DOCX files up to `4 MB`.
3. **Pillar 3 — Local-First Privacy & Zero-Paywall Integrity**
   - _Claim:_ Your career history stays on your device, and downloading your own CV is never behind a gate.
   - _RTBs:_ Browser `IndexedDB` persistence, 50-step Undo/Redo, offline deterministic ATS scorer (`ats-scorer.ts`) with Job Description keyword matching, JSON backup portability, and `AGPLv3` open-source code.

### Brand Lexicon

| Championed Terms (Use Consistently)                   | Banned Terms (Never Use)                                |
| :---------------------------------------------------- | :------------------------------------------------------ |
| _Lembar A4_, _Standar Harvard_, _Lolos ATS_           | _Template Estetik_, _CV Kekinian_, _CV Viral_           |
| _Tanpa Paywall_, _Tanpa Watermark_, _Tanpa Login_     | _Gratis Uji Coba_, _Freemium_, _Paket Pro_, _Premium_   |
| _Wawancara AI_, _Impor CV_, _Skor ATS_                | _AI Magic Writer_, _Revolusioner_, _Instan 1 Klik_      |
| _Draf CV_, _Unduh PDF_, _Unduh DOCX_, _Cadangan JSON_ | _Export Pro_, _Unlock Download_, _Synergy_, _Disruptif_ |

---

## Part 3 — Visual System ("Segel Aksara")

### Monogram Concept & Geometric Anatomy

The **Segel Aksara** (_Script Seal_) mark fuses three tactile editorial metaphors into a single crisp `64×64` geometric monogram:

1. **Split Fountain-Pen Nib Forming the Letter "A"** — Two symmetrical calligraphic nib halves (`M30.25 10 L13 46.5 L21.75 46.5 L28.25 32.5 A4.25 4.25 0 0 1 30.25 26.25 Z` and its right mirror) honor **Aksara** (script & authorship) and precision writing.
2. **Emerald Breather-Hole Dot** — Centered at `(32, 30)` with radius `2.75` inside the nib slit, representing both a fountain pen's ink breather hole and AksaraCV's **ATS verified status stamp**.
3. **Harvard Baseline Rule** — A solid `38×4.5` horizontal rule anchored at `(13, 50.5)` beneath the nib feet, directly echoing the iconic full-width horizontal divider rules of a Pure Harvard CV.

The primary app badge houses this monogram inside a `64×64` Ink Charcoal (`#111827`) rounded tile (`rx="12"`), giving instant legibility on light paper headers, browser tabs, PWA home screens, and social cards.

### Logo Lockup Ecosystem

| Variant                               | Usage Context                                                                              | Mark / Wordmark Spec                                                                                                               | Implementation / Asset                                                                   |
| :------------------------------------ | :----------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| **Primary Horizontal Lockup (Light)** | Desktop & mobile light studio header (`DocsHeaderBar`, `MobileNavDrawer`), docs, OpenGraph | Dark Charcoal Badge (`#111827` tile, `#FFFFFF` nib, `#24B47E` accent) + `Aksara` (`#111827`, `800`) + `CV` (`#0D6E4F`, `700`)      | `<AksaraLogo size="responsive" />` / `aksaracv_logo_primary_light_master.svg` (`264×64`) |
| **Primary Horizontal Lockup (Dark)**  | Dark headers, presentation decks, dark portal themes                                       | Open white nib + `#24B47E` accent (or charcoal badge with hairline border) + `Aksara` (`#FFFFFF`, `800`) + `CV` (`#24B47E`, `700`) | `<AksaraLogo theme="dark" />` / `aksaracv_logo_primary_dark_master.svg` (`264×64`)       |
| **Stacked Vertical Lockup (Light)**   | Square badges, splash screens, print collateral                                            | Centered `64×64` dark badge above centered `AksaraCV` wordmark                                                                     | `aksaracv_logo_stacked_light_master.svg` (`200×132`)                                     |
| **Badge Tile Symbol**                 | Browser favicon (`icon.svg`), Apple Touch Icon (`180×180`), PWA (`192` / `512`)            | `#111827` `rx="12"` tile + `#FFFFFF` nib + `#24B47E` breather hole & baseline                                                      | `<AksaraMark variant="badge" />` / `aksaracv_symbol_badge_dark_64x64.svg`                |
| **Open Mark (Light / Dark / Mono)**   | Watermarks, monochrome stamps, custom surfaces                                             | No container tile; `#111827` + `#0D6E4F` (light), `#FFFFFF` + `#24B47E` (dark), or single `#111827` ink (mono)                     | `<AksaraMark variant="mark" theme="light\|dark\|mono" />`                                |
| **Emerald Seal**                      | Verification stamps, achievement/editorial callouts                                        | `#0D6E4F` `rx="12"` tile + pure `#FFFFFF` nib, dot, and rule                                                                       | `<AksaraMark variant="seal" />` / `aksaracv_symbol_seal_emerald_64x64.svg`               |

### Clear Space & Minimum Size Rules

- **Clear Space (`x`):** Maintain a minimum exclusion zone of **`0.5×` the mark width** (`18px` for a `36px` desktop badge; `14px` for a `28px` mobile badge) on all four sides of any standalone logo lockup. Inside compact sticky bars (`DocsHeaderBar`), preserve at least `8px–12px` breathing room between the wordmark and adjacent buttons.
- **Minimum Rendered Sizes:**
  - **Primary Horizontal Lockup (`AksaraLogo`):** Minimum total width **`100px`** on `360px` mobile via `size="responsive"` (`28px` badge + `14px` wordmark), **`120px`** standard desktop (`size="md"`). Never shrink the horizontal lockup below `100px`.
  - **Standalone Symbol (`AksaraMark`):** Minimum **`24×24px`** in UI chrome; **`16×16px`** solely for browser tab favicons (`src/app/icon.svg`).
- **Wordmark Typography Lock:** Always typeset **AksaraCV** as a single unbroken compound word in **Plus Jakarta Sans** (`Aksara` at weight `800` / `tracking-tight`, `CV` at weight `700` / `tracking-normal`). Never add a space (_"Aksara CV"_), hyphen (_"Aksara-CV"_), or lowercase _"cv"_.

### Logo Misuse Anti-Patterns

- **Never** stretch, skew, rotate, or apply drop shadows, neon glows, or multi-stop gradients to the Segel Aksara mark.
- **Never** place the dark emerald `#0D6E4F` breather dot/rule inside the `#111827` dark badge tile — contrast drops below WCAG AA (`2.95:1`). Always use the calibrated **`#24B47E`** (`emerald-on-dark`, **`6.68:1`**) on `#111827` tiles.
- **Never** substitute another font for the wordmark, recolor the nib to unapproved hues, or place the Segel Aksara logo inside `#aksara-a4-editor-sheet` or exported user CV files (candidate CVs must stay 100% watermark-free).
- **Never** add decorative brand headers to the distraction-free `/wawancara` interview workspace; keep `/wawancara` focused exclusively on the conversation canvas.

### Color Architecture (WCAG 2.2 AA Verified)

Follows a disciplined **60-30-10 editorial print distribution** (60% warm paper/desk surfaces, 30% ink charcoal & slate typography, 10% emerald verification stamp & semantic alerts):

| Role                              | Token Name (`globals.css` / `tokens.json`)         | Hex       | Verified Contrast Ratio                                                        | Usage                                                                                                  |
| :-------------------------------- | :------------------------------------------------- | :-------- | :----------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| **Ink Charcoal (Primary)**        | `--color-primary` / `brand.charcoal.500`           | `#111827` | `17.74:1` on `#FFFFFF` · `16.85:1` on `#FAF9F6` · `15.72:1` on `#F3F1EC` (AAA) | Wordmark `Aksara`, badge tile, headings, primary chrome prose, `ErrorToast`, `InterviewFab`            |
| **Deep Emerald Stamp (Tertiary)** | `--color-tertiary` / `brand.emerald.500`           | `#0D6E4F` | `6.25:1` on `#FFFFFF` · `5.94:1` on `#FAF9F6` (AA)                             | Wordmark `CV` (light), primary download CTAs, active A4 field focus ring, passing ATS badges (`>= 80`) |
| **Calibrated Emerald On Dark**    | `--color-emerald-on-dark` / `brand.emerald.onDark` | `#24B47E` | `6.68:1` on `#111827` (AA)                                                     | Breather hole & Harvard baseline inside `#111827` badge tiles, dark-theme `CV` wordmark accent         |
| **Crisp A4 Paper**                | `--color-surface` / `surface.paper`                | `#FFFFFF` | —                                                                              | Physical `794×1123px` A4 sheet, sticky navbar, modals, cards                                           |
| **Warm Cotton Chrome**            | `--color-neutral` / `surface.cotton`               | `#FAF9F6` | —                                                                              | Secondary ribbons, slide-over drawers, PWA splash background, subtle hover states                      |
| **Recessed Stone Desk**           | `--color-surface-subtle` / `surface.desk`          | `#F3F1EC` | —                                                                              | Universal desk backdrop beneath A4 sheets and right half of OpenGraph card                             |
| **Hairline Rule**                 | `--color-outline` / `surface.outline`              | `#E5E7EB` | —                                                                              | `1px solid` architectural dividers, button borders, A4 sheet borders                                   |
| **Archival Slate (Secondary)**    | `--color-secondary` / `neutral.secondary`          | `#4B5563` | `7.56:1` on `#FFFFFF` · `7.18:1` on `#FAF9F6` (AAA)                            | Secondary UI labels, captions, helper copy                                                             |
| **Accessible Placeholder Slate**  | `--color-placeholder` / `neutral.placeholder`      | `#6B7280` | `4.83:1` on `#FFFFFF` (AA)                                                     | Inline Harvard sheet placeholder prompts                                                               |
| **Pure Press Ink**                | `neutral.ink`                                      | `#000000` | `21.00:1` on `#FFFFFF` (AAA)                                                   | Exclusively inside the A4 CV sheet, `@media print`, and exported PDF/DOCX                              |
| **Amber Seal (Warning)**          | `--color-warning` / `brand.amber.500`              | `#B45309` | `5.02:1` on `#FFFFFF` (AA)                                                     | Moderate ATS scores (`60–79`), multi-page warnings (`2 Hal. A4`)                                       |
| **Crimson Proof Mark (Error)**    | `--color-error` / `semantic.error`                 | `#B91C1C` | `6.47:1` on `#FFFFFF` (AA)                                                     | Destructive confirmations, low ATS scores (`< 60`), validation errors                                  |

### Typography System (3 Purpose-Built Families)

All three families are self-hosted cleanly via `next/font/google` in [src/app/layout.tsx](./src/app/layout.tsx) with `display: "swap"`:

| Font Family           | Loaded Weights                          | CSS Variable                                            | Role                                                                                                                                                                                                                            |
| :-------------------- | :-------------------------------------- | :------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Plus Jakarta Sans** | `400`, `500`, `600`, `700`, `800`       | `--font-plus-jakarta` (`font-sans`)                     | **Brand Wordmark & Studio Chrome** — `800` ExtraBold for `Aksara`, `700` Bold for `CV` & headings, `600` SemiBold for controls, `400`–`500` for body/modals. Weight `800` is loaded explicitly to prevent faux-bold distortion. |
| **Source Serif 4**    | `400`, `500`, `600`, `700` (+ `italic`) | `--font-source-serif-4` (`font-serif` / `font-harvard`) | **Pure Harvard Document Ink** — Reserved strictly for `#aksara-a4-editor-sheet`, `#aksara-a4-print-sheet`, `SamplePreviewModal`, and embedded vector PDF export. Never mixed into navbar chrome.                                |
| **JetBrains Mono**    | `400`, `500`, `600`                     | `--font-jetbrains-mono` (`font-mono`)                   | **Telemetry & Metrics** — Enforces `font-variant-numeric: tabular-nums` (`tabular-metric`) for ATS scores (`98/100`), zoom percentages (`100%`), page counters (`1 Hal. A4`), and domains (`aksara-cv.nawawwow.my.id`).         |

---

## Part 4 — Digital Touchpoints & Design Tokens

### React Brand Components ([src/components/ui/aksara-logo.tsx](./src/components/ui/aksara-logo.tsx))

- **`<AksaraLogo />`**: Primary horizontal lockup supporting `size="sm" | "md" | "lg" | "responsive"`, `markVariant="badge" | "mark" | "seal"`, and `theme="light" | "dark" | "mono"`.
  - Use **`size="responsive"`** in `DocsHeaderBar` (`28px` mark + `14px` text at `360px` mobile → `32px` / `15px` at `sm` → `36px` / `16px` at `md+`) to guarantee `0px` horizontal overflow on `360px` screens.
  - Use **`size="sm"`** inside `MobileNavDrawer` (`32px` mark + `14px` text).
- **`<AksaraMark />`**: Standalone `64×64` viewBox SVG emblem with automatic `aria-hidden="true"` and WCAG AA color calibration (`#24B47E` on dark/badge tiles, `#0D6E4F` on light surfaces, `#FFFFFF` on emerald seal).

### Design Token Pipeline

| File                                                                     | Format                          | Purpose                                                                                                                                                                                    |
| :----------------------------------------------------------------------- | :------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [src/styles/globals.css](./src/styles/globals.css)                       | Tailwind CSS v4 `@theme inline` | **Runtime Source of Truth** for all Next.js app utility classes (`bg-primary`, `text-tertiary`, `text-emerald-on-dark`, `bg-surface-subtle`, etc.).                                        |
| [src/styles/brand/tokens.json](./src/styles/brand/tokens.json)           | W3C DTCG JSON                   | Portable, tool-agnostic brand token schema (full Emerald/Charcoal/Amber tonal ramps + `emerald.onDark`, surfaces, semantics, fonts, radii, spacing) for Figma/Tokens Studio/external docs. |
| [src/styles/brand/brand-tokens.css](./src/styles/brand/brand-tokens.css) | Standard CSS Custom Properties  | Framework-free stylesheet (`:root`, `[data-theme="dark"]`, `@media (prefers-color-scheme: dark)` scoped to `:root[data-theme="system"]`) for marketing microsites or external embeds.      |

### Favicon, PWA & Social Metadata

- **Browser Favicon & App Icons:**
  - `src/app/icon.svg` — Vector Segel Aksara dark badge (`64×64` viewBox) automatically served at `/icon.svg`.
  - `src/app/apple-icon.png` — `180×180` Apple Touch Icon automatically served at `/apple-icon.png`.
  - `public/site.webmanifest` — Standalone PWA manifest (`theme_color: "#111827"`, `background_color: "#FAF9F6"`, `lang: "id"`) referencing `192×192` and `512×512` PNG icons in `public/brand/icons/`.
- **OpenGraph & Twitter Social Card (`1200×630`):**
  - Served via `src/app/opengraph-image.png` (mirrored in `public/brand/social/aksaracv_ogcard_default_light_1200x630.png`) with `twitter.card: "summary_large_image"` in `src/app/layout.tsx`.
  - **Layout Spec:** `6px` Deep Emerald top accent bar (`#0D6E4F`), 58/42 split across Warm Cotton (`#FAF9F6`) left editorial panel (Segel Aksara lockup, `50px` bold headline, subcopy, 3 single-row feature pills: `ATS 98/100`, `Wawancara AI`, `Impor PDF & DOCX`, monospace URL footer `aksara-cv.nawawwow.my.id`) and Stone Desk (`#F3F1EC`) right stage presenting a crisp `0px`-corner Pure Harvard A4 CV preview (`RAKA PRATAMA`) with `1:1 A4 PRINT PARITY · PDF & DOCX` footer pill.

---

## Part 5 — Asset Taxonomy & Brand Governance

### Canonical File Naming Convention

All brand assets under `public/brand/` follow strict lowercase snake-case taxonomy:

```text
[brand]_[element]_[variant]_[theme]_[size].[ext]
```

### Complete Brand Asset Inventory

| File Path                                                        | Dimensions / ViewBox | Theme      | Primary Use                                         |
| :--------------------------------------------------------------- | :------------------- | :--------- | :-------------------------------------------------- |
| `public/brand/logos/aksaracv_logo_primary_light_master.svg`      | `264×64` (vector)    | Light      | External docs, light slides, press kits             |
| `public/brand/logos/aksaracv_logo_primary_dark_master.svg`       | `264×64` (vector)    | Dark       | Dark presentations, dark banners                    |
| `public/brand/logos/aksaracv_logo_stacked_light_master.svg`      | `200×132` (vector)   | Light      | Square social avatars, print stickers               |
| `public/brand/symbols/aksaracv_symbol_badge_dark_64x64.svg`      | `64×64` (vector)     | Dark tile  | Primary app emblem & favicon source                 |
| `public/brand/symbols/aksaracv_symbol_mark_light_64x64.svg`      | `64×64` (vector)     | Light      | Open monogram on light editorial surfaces           |
| `public/brand/symbols/aksaracv_symbol_mark_dark_64x64.svg`       | `64×64` (vector)     | Dark       | Open monogram on charcoal/dark surfaces             |
| `public/brand/symbols/aksaracv_symbol_mark_mono_64x64.svg`       | `64×64` (vector)     | Monochrome | Single-ink print or emboss applications             |
| `public/brand/symbols/aksaracv_symbol_seal_emerald_64x64.svg`    | `64×64` (vector)     | Emerald    | Verification badge / stamp collateral               |
| `public/brand/icons/aksaracv_icon_apple_dark_180x180.png`        | `180×180` PNG        | Dark tile  | Master copy of `src/app/apple-icon.png`             |
| `public/brand/icons/aksaracv_icon_pwa_dark_192x192.png`          | `192×192` PNG        | Dark tile  | PWA Android home-screen icon (`site.webmanifest`)   |
| `public/brand/icons/aksaracv_icon_pwa_dark_512x512.png`          | `512×512` PNG        | Dark tile  | PWA splash screen & store icon (`site.webmanifest`) |
| `public/brand/social/aksaracv_ogcard_default_light_1200x630.png` | `1200×630` PNG       | Light      | Master copy of `src/app/opengraph-image.png`        |

### Lightweight Governance & Pre-Release Brand Checklist

Before shipping any new marketing asset, UI component, or major release, verify:

1. **Token Synchronization:** Any color or font update in `src/styles/globals.css` is mirrored 1:1 in `DESIGN.md`, `src/styles/brand/tokens.json`, and `src/styles/brand/brand-tokens.css`.
2. **Contrast & Print Integrity:** All text and mark accents pass WCAG 2.2 AA (`>= 4.5:1`), `#aksara-a4-editor-sheet` stays strictly `794px` / `0px` radius / watermark-free, and `360px` mobile maintains `0px` horizontal overflow.
3. **Copy Discipline:** New Indonesian microcopy follows the **Voice Blueprint** & **Banned Terms** list (zero fake urgency, zero paywall language, zero unverified claims).
4. **Asset Parity:** Whenever the OpenGraph card or PWA icons are updated, both the Next.js App Router entry (`src/app/opengraph-image.png`, `src/app/icon.svg`, `src/app/apple-icon.png`) and its canonical master under `public/brand/` remain byte-identical.
