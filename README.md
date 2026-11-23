# AksaraCV

> **Platform pembuat CV ATS berbahasa Indonesia berbasis Next.js — gratis tanpa paywall saat unduh PDF/DOCX, dioptimalkan untuk standar Harvard, bantuan AI berbahasa Indonesia, dan pengeditan nyaman dari HP maupun desktop.**

[![Next.js](https://img.shields.io/badge/Next.js-15%2B-111827?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-0D6E4F?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0D6E4F?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Design System](https://img.shields.io/badge/Design_Spec-DESIGN.md-B45309?style=flat-square)](./DESIGN.md)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-4B5563?style=flat-square)](./LICENSE)

---

## Overview & Key Features

**AksaraCV** is an Indonesian-language (`id-ID`) web application built to solve the primary friction faced by Indonesian job seekers: bloated CV builders that lock PDF downloads behind surprise paywalls and decorative templates that fail Applicant Tracking System (ATS) parsers.

All user-facing copy, CV templates, ATS diagnostics, and AI writing prompts are crafted natively in **Bahasa Indonesia** while maintaining an editorial visual system defined in [DESIGN.md](./DESIGN.md).

### Core Product Capabilities

- **Direct Google Docs-Style Pure Harvard Editor (`/`):** Opens immediately into a distraction-free centered A4 Pure Harvard canvas (`Source Serif 4`, crisp `0px` corners, monochrome hierarchy, zero photo boxes) with guided placeholder blocks ready to type in place.
- **100% Bahasa Indonesia Interface (+ EN CV Toggle):** Native Indonesian studio UI paired with 1-click **ID / EN** CV header switching and visibility toggles across 7 ATS-safe sections (*Ringkasan Profil*, *Pengalaman Kerja*, *Proyek*, *Pendidikan*, *Organisasi & Kepemimpinan*, *Keahlian*, *Sertifikasi & Lisensi*).
- **Gratis Tanpa Jebakan Paywall:** Real-time inline A4 editing with clean vector `@media print` **PDF** export and structured Pure Harvard **DOCX** download — empty placeholder blocks are automatically omitted on export.
- **Slide-Over ATS Score & Keyword Checker:** Non-intrusive right drawer evaluating section completeness, quantifiable impact metrics, and keyword match against a target *job description* directly alongside the live multi-page A4 Harvard canvas.
- **Inline AI Co-Writer (Bahasa Indonesia):** Context-aware `AI` trigger directly on experience, project, and organization bullets that rewrites raw notes into concise, metric-driven achievement statements.
- **Local-First Persistence (No Login):** Auto-saves multiple drafts locally in browser IndexedDB with legacy draft migration and 1-click JSON backup export/import.

---

## Architecture

AksaraCV follows a **Next.js App Router** architecture with strict separation between the Google Docs-inspired inline editor, the semantic print mirror (`#aksara-a4-print-sheet`), the deterministic ATS parser/scorer, the AI rewriting API route, and the Pure Harvard DOCX/PDF export engine.

```mermaid
flowchart LR
    User["Pencari Kerja (HP / Desktop)"] --> Editor["Direct Inline A4 Harvard Editor (/)"]
    Editor --> Store["Local Draft & State (IndexedDB / Zustand)"]
    Editor --> ATS["Slide-Over ATS Drawer & /cek-ats"]
    Editor --> AI["POST /api/ai/rewrite (Bahasa Indonesia)"]
    AI --> Editor
    Editor --> PrintMirror["Semantic Pure Harvard Print Mirror & DOCX Builder"]
    PrintMirror --> Export["Free Export Engine (PDF / DOCX)"]
```

### Repository Structure

```text
aksara-cv/
├── DESIGN.md                  # Normative design tokens & editorial UI guidelines
├── README.md                  # Project documentation & onboarding guide
├── LICENSE                    # GNU Affero General Public License v3.0 (GNU AGPLv3)
├── .env.local.example         # Environment variable template
├── next.config.ts             # Next.js configuration & Indonesian SEO headers
├── package.json               # Dependencies & npm scripts
└── src/
    ├── app/                   # Next.js App Router pages (/ direct editor, redirects for /buat-cv, /template-ats & /cek-ats)
    │   ├── api/               # Route handlers (/api/ai/rewrite, /api/export/docx)
    │   └── layout.tsx         # Root layout with Source Serif 4 (A4 sheet), Plus Jakarta Sans & JetBrains Mono
    ├── components/            # UI primitives matching DESIGN.md (warm desk surface, emerald ATS signals)
    │   ├── editor/            # Google Docs 2-tier header bar, direct inline A4 Harvard sheet, ATS & AI drawers
    │   ├── preview/           # Clean semantic Pure Harvard A4 print mirror & overflow estimator
    │   └── ats/               # ATS score gauge & keyword gap diagnostics
    ├── lib/                   # Core business logic
    │   ├── ats-scorer.ts      # Deterministic ATS scoring & Indonesian action-verb checks
    │   ├── cv-schema.ts       # Zod schema, export sanitizer & legacy draft normalizer
    │   ├── docx-builder.ts    # Pure Harvard serif OOXML DOCX builder
    │   └── export-pdf.ts      # Watermark-free A4 PDF & DOCX export helpers
    └── styles/                # Global Tailwind CSS v4 theme tokens & @media print rules
```

---

## Prerequisites

Ensure the following tools are installed before setting up the project locally:

- **Node.js** `>= 20.0.0` (LTS recommended)
- **npm** `>= 10.0.0`
- **Git** `>= 2.40.0`

---

## Quick Start

Clone the repository, install dependencies, configure environment variables, and launch the development server in under 30 seconds:

```bash
git clone https://github.com/aksara-cv/aksara-cv.git
cd aksara-cv
npm install
cp .env.local.example .env.local
npm run dev
```

Open `http://localhost:3000` in your browser to launch the Pure Harvard inline CV editor directly (legacy `/buat-cv` and `/template-ats` paths redirect cleanly to `/`).

---

## Environment

Configure `.env.local` for local development. Core CV editing, ATS scoring, and PDF export work offline/client-side without requiring any external keys; AI rewriting features require an LLM provider key.

| Variable | Description | Type | Default | Required |
| :--- | :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | Canonical base URL for OpenGraph and Indonesian SEO metadata | `string` | `http://localhost:3000` | Yes |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | Default UI and template language locale (`id` for Bahasa Indonesia) | `string` | `id` | Yes |
| `GEMINI_API_KEY` | API key for Indonesian AI bullet-point rewriting (`/api/ai/rewrite`) | `string` | `""` | No |
| `AI_MODEL_NAME` | Target model identifier for CV phrasing suggestions | `string` | `gemini-3.8-flash` | No |
| `NEXT_PUBLIC_ENABLE_AI` | Toggles AI Co-Writer UI panels inside the editor | `boolean` | `true` | No |

---

## Usage

### 1. Running the Indonesian Web App Locally

Start the Next.js development server and inspect the core SEO landing routes:

```bash
npm run dev
# Output:
# ▲ Next.js 15.x
# - Local:        http://localhost:3000
# - Routes:       / (Beranda), /buat-cv (Editor), /template-ats, /cek-ats
```

### 2. Scoring a CV Against an Indonesian Job Description

The deterministic ATS engine in `src/lib/ats-scorer.ts` evaluates section completeness, numeric achievements, and Indonesian/English keyword alignment:

```typescript
import { evaluateAtsScore, type CvDocument } from "@/lib/ats-scorer";

const cvDraft: CvDocument = {
  fullName: "Raka Pratama",
  headline: "Frontend Engineer",
  summary: "Membangun aplikasi web Next.js dengan fokus aksesibilitas dan performa.",
  experiences: [
    {
      role: "Frontend Developer",
      company: "PT Karya Digital Nusantara",
      period: "Jan 2024 – Sekarang",
      highlights: [
        "Memangkas waktu muat halaman checkout sebesar 38% melalui code-splitting Next.js.",
        "Mengembangkan sistem komponen UI yang memenuhi standar kontras WCAG 2.2 AA.",
      ],
    },
  ],
  skills: ["TypeScript", "Next.js", "Tailwind CSS", "Playwright"],
};

const result = evaluateAtsScore(cvDraft, "Dibutuhkan Frontend Engineer menguasai Next.js, TypeScript, dan Tailwind CSS");
console.log(result);
// Expected output:
// { score: 94, matchedKeywords: ["Next.js", "TypeScript", "Tailwind CSS"], warnings: [] }
```

### 3. Calling the AI Co-Writer Endpoint (`POST /api/ai/rewrite`)

Send a raw Indonesian work bullet to obtain concise, impact-oriented ATS phrasing:

```bash
curl -X POST http://localhost:3000/api/ai/rewrite \
  -H "Content-Type: application/json" \
  -d '{
    "role": "Admin Operasional",
    "rawText": "Mengurus data gudang harian dan rekap invoice pakai excel"
  }'
```

Expected JSON response:

```json
{
  "suggestions": [
    "Mengelola rekonsiliasi stok gudang harian dan 120+ invoice per minggu menggunakan Microsoft Excel dengan tingkat akurasi 99%.",
    "Menyusun laporan inventaris mingguan yang mempercepat proses audit operasional sebesar 25%."
  ]
}
```

---

## Testing

Run targeted tests first during feature development, followed by lint, typecheck, and full production build verification before opening a pull request:

```bash
# Run a single unit test file
npm test -- src/lib/ats-scorer.test.ts

# Run the full test suite
npm test

# Lint and TypeScript static checks
npm run lint
npx tsc --noEmit

# Verify production Next.js build
npm run build
```

---

## Contributing

Contributions are welcome! Please align all UI updates with [DESIGN.md](./DESIGN.md) and follow standard GitHub Flow:

1. Create a short-lived feature branch from `main` (e.g., `feat/harvard-template` or `fix/pdf-page-break`).
2. Keep UI copy in natural, clear **Bahasa Indonesia** and avoid generic SaaS buzzwords.
3. Verify all tests, `npm run lint`, and `npx tsc --noEmit` pass before submitting a Pull Request.
4. See [CONTRIBUTING.md](./CONTRIBUTING.md) (when added) for commit message conventions (`Conventional Commits`).

---

## License

Distributed under the **GNU Affero General Public License v3.0 (GNU AGPLv3)**. See [LICENSE](./LICENSE) for full terms.
