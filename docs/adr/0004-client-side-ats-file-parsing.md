# 0004. Client-Side PDF and DOCX Parsing for Standalone /cek-ats Route

Date: 2026-11-17
Status: Accepted
Deciders: Engineering & Product Lead

## Context
Visitors landing on `/cek-ats` need to evaluate existing `.pdf` or `.docx` resumes alongside pasted text or saved AksaraCV drafts. Uploading raw CVs (containing phone numbers, addresses, and career history) to a server endpoint increases privacy risk, server bandwidth, and DoS surface area.

## Decision
We will execute `.pdf` and `.docx` text extraction **100% client-side in the browser** (`src/lib/cv-text-extractor.ts`) using `pdfjs-dist` (for PDF text items) and `mammoth` (for DOCX raw text extraction), bounded by a `5MB` file size cap and strict file signature checks before passing normalized text to `evaluateAtsScore`.

## Alternatives Considered
1. **Server-side upload endpoint (`POST /api/ats/parse`):**
   - Pros: Smaller client bundle for `/cek-ats`.
   - Cons: Sends user PII over the network, increases server memory risk from malformed PDFs/zip bombs, and adds latency.
   - Reason for Rejection: Weakens privacy guarantee and adds unnecessary backend attack surface.
2. **Paste text only (no file upload):**
   - Pros: Zero extra dependencies.
   - Cons: High friction for users who only have a `.pdf` or `.docx` file on mobile/desktop.
   - Reason for Rejection: Poor UX on the `/cek-ats` SEO entry route.

## Consequences
### Positive
- Uploaded CV files never leave the user's device.
- Also surfaces real ATS readability issues (e.g., if an uploaded PDF yields 0 extracted characters, the user is immediately warned that their PDF is likely a scanned/rasterized image!).

### Negative
- Adds lazy-loaded client bundle weight exclusively on `/cek-ats`.

### Neutral
- Must bundle or configure the `pdf.js` worker cleanly for Next.js App Router (loaded dynamically only inside `/cek-ats`).

## Compliance & Invariants
- Never send uploaded `.pdf` or `.docx` binaries to any Next.js API route.
- Handle empty/scanned PDF extraction (`text.trim().length < 30`) with an explicit ATS warning explaining that image-based PDFs cannot be parsed by ATS software.
