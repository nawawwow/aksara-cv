# Threat Model: AksaraCV MVP v1.0

- **Date**: 2026-11-17
- **Author**: Engineering & Security Lead
- **Status**: Completed

---

## 1. System Overview & Boundaries

AksaraCV handles sensitive personal identifiable information (PII: full name, email, phone number, career history, optional profile photo) primarily inside the user's browser (`IndexedDB` + `Zustand`). Two Next.js API routes cross the client-to-server trust boundary:
1. `POST /api/ai/rewrite` — forwards sanitized bullet text to Google Gemini (or runs local fallback).
2. `POST /api/export/docx` — converts a validated `CvDocument` JSON payload into a `.docx` download stream.

Uploaded `.pdf`/`.docx` files in `/cek-ats` remain strictly inside the browser sandbox.

---

## 2. Data Flow Diagram (DFD)

```mermaid
flowchart LR
    User(["Job Seeker Browser"]) -->|"Local Read/Write (PII)"| IDB[("IndexedDB Drafts")]
    User -->|"Local File Parse (<=5MB)"| Parser["pdfjs-dist / mammoth"]
    User -- "HTTPS POST /api/export/docx (<=512KB)" --> DocxAPI["DOCX Builder Route"]
    User -- "HTTPS POST /api/ai/rewrite (<=4KB, optional BYOK)" --> AiAPI["AI Rewrite Route"]
    subgraph Trust Boundary (Next.js Server)
        DocxAPI
        AiAPI
        RateLimit["Per-IP Sliding Window"]
        AiAPI --> RateLimit
    end
    AiAPI -- "HTTPS (TLS)" --> Gemini["Google Gemini API"]
```

---

## 3. STRIDE Threat Analysis Matrix

| Threat Category | Specific Threat Description | Impact / Severity | Mitigation Controls | Status |
| :--- | :--- | :--- | :--- | :--- |
| **S - Spoofing** | Attacker spoofs `x-forwarded-for` header to bypass per-IP rate limiting on `/api/ai/rewrite` | Medium | Trust only platform-verified IP header or fallback socket IP; apply global burst ceiling alongside per-IP limiter | Planned (Phase 3) |
| **T - Tampering** | Malicious JSON / oversized image payload sent to `/api/export/docx` or XSS via CV fields / uploaded `.docx` / `.pdf` | High | Strict Zod validation (`max` lengths, URL protocol allowlist `https:`/`mailto:`, MIME + magic-byte checks for PNG/JPEG photos <=400KB); React auto-escaping (zero `dangerouslySetInnerHTML`) | Planned (Phase 3) |
| **T - Tampering** | Prompt injection inside `rawText` or `role` on `/api/ai/rewrite` to hijack model instructions | Medium | Wrap `rawText` in XML delimiters inside system prompt, enforce structured JSON output schema, cap `rawText` <= 1000 chars | Planned (Phase 3) |
| **R - Repudiation** | Abuse or error investigation without leaking user PII | Low | Emit structured request metadata logs (`timestamp`, `route`, `status`, `durationMs`, `rateLimited`) while omitting CV body, emails, and API keys | Planned (Phase 3) |
| **I - Information Disclosure** | Leakage of `GEMINI_API_KEY` or user BYOK `x-gemini-api-key` in client bundle, logs, or error stacks | Critical | Keep `GEMINI_API_KEY` strictly server-only (never `NEXT_PUBLIC_`); store optional BYOK key only in browser `sessionStorage`; strip stack traces from API error JSON | Planned (Phase 3) |
| **D - Denial of Service** | Quota exhaustion ("Denial of Wallet") on `/api/ai/rewrite`, or memory exhaustion via giant payload on `/api/export/docx` or `/cek-ats` zip-bomb DOCX | High | Sliding-window rate limit on `/api/ai/rewrite`, `8s` upstream timeout, strict `512KB` cap on `/api/export/docx`, `5MB` file cap + `10s` parse timeout on `/cek-ats` | Planned (Phase 3) |
| **E - Elevation of Privilege** | SSRF or arbitrary file read via image URLs in DOCX export or `photoDataUrl` | High | Disallow remote image fetching in `docx-builder.ts`; accept only validated base64 `data:image/png;base64,...` or `data:image/jpeg;base64,...` buffers decoded safely | Planned (Phase 3) |

---

## 4. Residual Risks & Action Items

- [ ] Configure strict security headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`) in `next.config.ts`.
- [ ] Add automated secret-scanning check and dependency vulnerability audit (`npm audit`) in GitHub Actions CI.
- [ ] Write negative security tests for `/api/ai/rewrite` (oversized input, `429` rate limit) and `/api/export/docx` (invalid image MIME, oversized payload `413`, `javascript:` URLs).
