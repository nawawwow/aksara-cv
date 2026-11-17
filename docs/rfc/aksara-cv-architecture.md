# RFC: AksaraCV System Architecture & Technical Contracts

- **Status**: Approved
- **Author**: Engineering Lead
- **Date**: 2026-11-17
- **Reviewers**: Product & Security

---

## 1. Background & Motivation

AksaraCV requires an architecture that delivers sub-50ms editing responsiveness, offline resilience after initial load, strict ATS-compliant document output, and zero-server-storage privacy for user CVs—while safely exposing an AI rewriting endpoint and DOCX generator without user accounts.

---

## 2. Proposed Architecture & System Design (C4 Model)

### 2.1 System Context & Container Diagram

```mermaid
flowchart TB
    User["Pencari Kerja (Desktop >=1024px / Mobile <1024px)"]

    subgraph Browser["Browser Runtime (Client-Side)"]
        Pages["Next.js App Router UI (/, /buat-cv, /template-ats, /cek-ats)"]
        Store["Zustand Store + IndexedDB Adapter (Multi-Draft)"]
        Scorer["Deterministic ATS Scorer (src/lib/ats-scorer.ts)"]
        FileParser["Client File Extractor (pdfjs-dist / mammoth)"]
        PrintEngine["A4 Preview DOM + @media print Vector PDF"]
    end

    subgraph Server["Next.js Server / Route Handlers"]
        AiRoute["POST /api/ai/rewrite (Zod + Rate Limiter)"]
        DocxRoute["POST /api/export/docx (Zod + docx OOXML Builder)"]
    end

    Gemini["Google Gemini API (gemini-3.8-flash)"]

    User --> Pages
    Pages <--> Store
    Pages --> Scorer
    Pages --> FileParser
    FileParser --> Scorer
    Pages --> PrintEngine
    Pages -- "HTTPS JSON (optional x-gemini-api-key)" --> AiRoute
    AiRoute -- "HTTPS (Server Key or BYOK)" --> Gemini
    Pages -- "HTTPS JSON (CvDocument)" --> DocxRoute
```

### 2.2 Planned Directory & Module Boundaries

```text
src/
├── app/
│   ├── layout.tsx                  # Root layout (id-ID, fonts, metadata)
│   ├── page.tsx                    # Landing page (/)
│   ├── buat-cv/page.tsx            # Split-pane CV editor (/buat-cv)
│   ├── template-ats/page.tsx       # Template gallery (/template-ats)
│   ├── cek-ats/page.tsx            # 3-mode ATS checker (/cek-ats)
│   └── api/
│       ├── ai/rewrite/route.ts     # POST /api/ai/rewrite
│       └── export/docx/route.ts    # POST /api/export/docx
├── components/
│   ├── ui/                         # DESIGN.md primitives (44px buttons, inputs, cards, badges)
│   ├── editor/                     # Section forms, draft manager, AI rewrite drawer, mobile switcher
│   ├── preview/                    # HarvardAtsTemplate, ModernAtsTemplate, A4SheetFrame
│   └── ats/                        # AtsScoreGauge, KeywordGapList, FileDropzone
├── lib/
│   ├── cv-schema.ts                # Zod schemas & TypeScript contracts
│   ├── ats-scorer.ts               # Deterministic scoring + Indonesian action verbs
│   ├── cv-text-extractor.ts        # Client-side PDF/DOCX text extraction & normalization
│   ├── docx-builder.ts             # Pure OOXML document builder (used by /api/export/docx)
│   ├── export-pdf.ts               # Print title helper & window.print orchestration
│   ├── rate-limit.ts               # Sliding-window IP rate limiter
│   └── ai-fallback.ts              # Deterministic Indonesian bullet improver fallback
├── store/
│   ├── cv-store.ts                 # Zustand store
│   └── indexeddb-storage.ts        # IndexedDB multi-draft persistence adapter
└── styles/
    └── globals.css                 # Tailwind v4 @theme tokens & @media print A4 rules
```

---

## 3. Core Data Contracts

### 3.1 `CvDocument` Schema (`src/lib/cv-schema.ts`)

```typescript
export type TemplateId = "harvard" | "modern-ats";
export type CvLocale = "id" | "en";

export interface CvContact {
  email: string;
  phone: string;
  location: string;
  linkedin?: string;
  portfolio?: string;
}

export interface CvExperience {
  id: string;
  role: string;
  company: string;
  location?: string;
  period: string;
  highlights: string[];
}

export interface CvEducation {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  period: string;
  gpa?: string;
  highlights?: string[];
}

export interface CvOrganization {
  id: string;
  role: string;
  organization: string;
  period: string;
  highlights: string[];
}

export interface CvDocument {
  id: string;
  draftTitle: string;
  updatedAt: string;
  templateId: TemplateId;
  cvLocale: CvLocale;
  fullName: string;
  headline: string;
  photoDataUrl?: string; // Rendered only when templateId === "modern-ats"
  contact: CvContact;
  summary: string;
  experiences: CvExperience[];
  educations: CvEducation[];
  organizations: CvOrganization[];
  skills: string[];
  certifications: string[];
}
```

### 3.2 `evaluateAtsScore` Contract (`src/lib/ats-scorer.ts`)

- Accepts `CvDocument | string` (either structured draft or extracted raw text from `/cek-ats`) and optional `jobDescription: string`.
- Returns:
  - `score: number` (`0..100`)
  - `breakdown: { completeness: number; impactMetrics: number; actionVerbs: number; keywordMatch: number; formatting: number }`
  - `matchedKeywords: string[]`
  - `missingKeywords: string[]`
  - `warnings: AtsWarning[]` (localized Bahasa Indonesia diagnostics with severity `"pass" | "warn" | "error"`)

### 3.3 API Endpoint Contracts

1. **`POST /api/ai/rewrite`**
   - Request body: `{ role: string (1..120 chars), rawText: string (5..1000 chars), targetKeywords?: string[] }`
   - Optional request header: `x-gemini-api-key` (user-supplied BYOK key, never logged).
   - Response `200 OK`: `{ suggestions: string[], source: "gemini" | "fallback" }`
   - Error responses: `400` (Zod validation error), `429` (rate limit exceeded + `Retry-After`), `502` (upstream Gemini failure with safe Indonesian message).

2. **`POST /api/export/docx`**
   - Request body: `CvDocument` (validated via Zod, max body `512KB`, optional `photoDataUrl` restricted to `image/png` or `image/jpeg` <= `400KB`).
   - Response `200 OK`: Binary `.docx` stream with `Content-Disposition: attachment; filename="<sanitized-name>-CV.docx"`.
   - Error responses: `400` (invalid schema), `413` (payload too large).

---

## 4. Failure Modes & Resilience

- **IndexedDB Unavailable (Private/Incognito Edge Cases):** Automatically degrade storage adapter to in-memory + `localStorage` fallback with a non-blocking Indonesian banner warning the user to export JSON backup.
- **Gemini Upstream Timeout / Outage / Missing Key:** Enforce an `8s` `AbortController` timeout on Gemini requests; if `GEMINI_API_KEY` and `x-gemini-api-key` are absent, return deterministic local Indonesian bullet-enhancement suggestions (`source: "fallback"`).
- **Malformed PDF/DOCX Upload on `/cek-ats`:** Enforce `5MB` client file limit, MIME + magic-byte verification, and worker timeout (`10s`); show actionable Indonesian recovery message directing the user to paste plain text.
- **Print Margin Discrepancy:** Define explicit `@page { size: A4 portrait; margin: 14mm 16mm; }` inside `@media print` and hide all editor navigation/toolbars with `.print:hidden`.

---

## 5. Non-Functional & Compliance Invariants

- **Design Tokens:** Tailwind CSS v4 `@theme` variables in `src/styles/globals.css` MUST map 1:1 to `DESIGN.md` YAML tokens.
- **Strict TypeScript:** `strict: true`, zero `any` types across `src/`.
- **Observability:** Structured JSON server logs (`route`, `status`, `durationMs`, `source`) with strict redaction of CV PII and API keys.
