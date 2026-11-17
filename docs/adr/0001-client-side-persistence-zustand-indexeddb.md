# 0001. Client-Side Persistence with Zustand and IndexedDB

Date: 2026-11-17
Status: Accepted
Deciders: Engineering & Product Lead

## Context
AksaraCV promises zero-friction CV creation without forced registration, login, or paywalls. Users frequently edit multiple tailored CVs (e.g., for different roles or in Indonesian vs. English) and expect work to survive page refreshes or accidental tab closes, plus the ability to store an optional compressed profile photo for the `modern-ats` template.

## Decision
We will manage client editor state with **Zustand** backed by a custom **IndexedDB** multi-draft persistence adapter (with automatic fallback to in-memory/`localStorage` if IndexedDB is blocked), alongside explicit `.json` draft export and import actions.

## Alternatives Considered
1. **Zustand + `localStorage` only:**
   - Pros: Zero setup, synchronous reads.
   - Cons: ~5MB origin quota shared across keys, synchronous main-thread serialization lag, awkward handling of multiple drafts and base64 images.
   - Reason for Rejection: Insufficient headroom for multi-draft CVs and optional photos.
2. **Server-Side Database (PostgreSQL / Supabase) + Auth:**
   - Pros: Cross-device sync.
   - Cons: Introduces login friction, PII storage compliance burden, hosting cost, and contradicts local-first privacy.
   - Reason for Rejection: Deferred beyond MVP v1.0.

## Consequences
### Positive
- Zero login friction and complete user data privacy (CV content never leaves the browser except when explicitly invoking `/api/ai/rewrite` or `/api/export/docx`).
- Supports multi-draft management and resilient autosave.

### Negative
- Clearing browser site data deletes local drafts unless the user exports a `.json` backup.

### Neutral
- Requires async hydration handling in Next.js Client Components to avoid SSR/CSR hydration mismatches.

## Compliance & Invariants
- State hydration MUST run inside `useEffect` / Zustand `onRehydrateStorage` without reading `window.indexedDB` during SSR.
- Provide visible JSON backup/restore buttons inside the draft manager.
