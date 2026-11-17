# 0003. AI Co-Writer Protection via Rate Limiting, Zod Validation, and BYOK Fallback

Date: 2026-11-17
Status: Accepted
Deciders: Engineering & Product Lead

## Context
AksaraCV offers an Indonesian AI bullet-point rewriter at `POST /api/ai/rewrite` powered by Gemini (`gemini-3.8-flash`) without requiring user authentication. Without controls, a public LLM proxy route is vulnerable to quota exhaustion (Denial of Wallet), prompt abuse, or total failure when `GEMINI_API_KEY` is omitted in local/self-hosted environments.

## Decision
We will protect `POST /api/ai/rewrite` with:
1. Strict Zod schema validation (`role`, `rawText` max 1000 chars, optional `targetKeywords` max 15 items).
2. Per-IP sliding-window rate limiting (`src/lib/rate-limit.ts`, returning HTTP `429` with `Retry-After`).
3. Optional BYOK (Bring Your Own Key) support via request header `x-gemini-api-key` stored only in the user's browser (`sessionStorage`), used only for that request and never logged.
4. Graceful local deterministic fallback (`src/lib/ai-fallback.ts`) when neither server `GEMINI_API_KEY` nor BYOK key is present.

## Alternatives Considered
1. **Require user login before AI access:**
   - Pros: Per-user quota tracking.
   - Cons: Adds auth complexity and breaks friction-free onboarding.
   - Reason for Rejection: Deferred beyond MVP v1.0.
2. **Pure BYOK only:**
   - Pros: Zero server API cost.
   - Cons: Poor UX for non-technical job seekers who do not have a Gemini API key.
   - Reason for Rejection: Hurts core accessibility for Indonesian fresh graduates.

## Consequences
### Positive
- Protects shared Gemini quota from automated bursts while keeping AI accessible out of the box.
- Application remains 100% functional offline or without `GEMINI_API_KEY`.

### Negative
- In-memory rate limiting resets across serverless cold starts (acceptable for MVP; upgradeable to Upstash Redis without changing route contract).

### Neutral
- System prompt must explicitly isolate user-supplied `rawText` as untrusted data to mitigate prompt injection.

## Compliance & Invariants
- Never log `x-gemini-api-key`, `GEMINI_API_KEY`, or raw CV text in server logs.
- Unit/integration tests MUST verify `400`, `429`, BYOK header precedence, and local fallback behavior.
