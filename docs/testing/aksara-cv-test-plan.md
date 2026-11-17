# Test Plan & Verification Matrix: AksaraCV MVP v1.0

- **Author**: Engineering Lead
- **Date**: 2026-11-17
- **Target Coverage**: >= 85% branch coverage on `src/lib/`

---

## 1. Scope & Verification Strategy (Testing Trophy)

1. **Static Analysis Gate:** TypeScript (`npx tsc --noEmit`) + ESLint (`npm run lint`) + `DESIGN.md` token compliance check.
2. **Unit Tests (Vitest):** Pure deterministic logic (`cv-schema.ts`, `ats-scorer.ts`, `ai-fallback.ts`, `rate-limit.ts`, `docx-builder.ts`).
3. **Integration Tests (Vitest + React Testing Library):**
   - Route handler integration tests (`POST /api/ai/rewrite`, `POST /api/export/docx`) with mocked Gemini `fetch`.
   - Store + IndexedDB persistence adapter tests & editor/preview UI interaction tests.
4. **E2E & Visual/A11y Smoke Tests (Playwright):**
   - Full user journeys across `/`, `/buat-cv`, `/template-ats`, `/cek-ats` on Desktop (`1280x800`) and Mobile (`390x844`).
   - Verify zero horizontal overflow on mobile, `>= 44px` tap targets, `@media print` DOM isolation, and DOCX download response.

---

## 2. Test Matrix

| Component / Module | Test Level | Scenario | Expected Outcome | Automated? |
| :--- | :--- | :--- | :--- | :--- |
| `src/lib/cv-schema.ts` | Unit | Valid & invalid `CvDocument` payloads (bad URL, oversized photo, missing name) | Zod accepts valid data and rejects invalid inputs with Indonesian messages | Yes (Vitest) |
| `src/lib/ats-scorer.ts` | Unit | Complete CV vs empty CV + Indonesian/English job description | Deterministic `0–100` score, accurate `matchedKeywords`, `missingKeywords`, and warnings | Yes (Vitest) |
| `src/lib/docx-builder.ts` | Unit | Build `.docx` for `harvard` (no photo) and `modern-ats` (with photo) | Produces valid OOXML buffer (`PK` header) containing all CV text without layout tables | Yes (Vitest) |
| `src/lib/rate-limit.ts` | Unit | Requests within limit vs burst exceeding limit across window | Allows up to threshold, blocks excess with `retryAfterSeconds > 0` | Yes (Vitest) |
| `POST /api/ai/rewrite` | Integration | Valid request with mocked Gemini, missing key fallback, invalid body, rate-limit `429` | Returns `200` (`gemini` or `fallback`), `400`, or `429` with `Retry-After` | Yes (Vitest) |
| `POST /api/export/docx` | Integration | Valid `CvDocument` vs invalid schema / oversized `photoDataUrl` | Returns `200` `.docx` binary or `400`/`413` JSON error | Yes (Vitest) |
| `src/lib/cv-text-extractor.ts` | Integration | Parse sample `.docx` and empty/scanned `.pdf` text scenario | Extracts text cleanly; surfaces scanned-PDF ATS warning when text < 30 chars | Yes (Vitest) |
| Editor + Store (`/buat-cv`) | Integration | Edit field, switch template (`harvard` <-> `modern-ats`), toggle `id`/`en` headings | Preview updates immediately; photo hidden in `harvard`; draft persisted | Yes (RTL) |
| Mobile & Print Flow | E2E | Mobile `390x844` Edit/Preview toggle, desktop split-pane, `/cek-ats` paste flow | Zero horizontal scroll, `>= 44px` buttons, A4 `0px` preview corners, print hides chrome | Yes (Playwright) |

---

## 3. Verification Commands (Single-Test First)

```powershell
# Targeted unit/integration test during TDD
npm test -- src/lib/ats-scorer.test.ts

# Full unit & integration test suite
npm test

# Static checks & build gate
npm run lint
npx tsc --noEmit
npm run build

# E2E smoke suite
npx playwright test
```
