# Contributing to AksaraCV

Thank you for your interest in contributing to **AksaraCV**! This guide documents our development workflow, code conventions, and release verification standards.

---

## Development Setup

Ensure you have **Node.js `>= 20.0.0`** (Node 22 LTS recommended) and **npm `>= 10.0.0`** installed:

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

For end-to-end tests, install Playwright Chromium once:

```bash
npx playwright install chromium
```

---

## Language & Editorial Policy

- **User-Facing Copy (Bahasa Indonesia):** All UI labels, tooltips, error messages, ARIA labels, and sample CV profiles must use natural, honest **Bahasa Indonesia** without generic SaaS buzzwords.
- **Technical Artifacts (English):** Write code identifiers, inline comments, TypeScript docstrings, PR descriptions, issue descriptions, and Git commit messages strictly in **English**.
- **Design Compliance:** All visual changes must follow [DESIGN.md](./DESIGN.md) — preserve the fixed `794×1123px` Pure Harvard A4 canvas (`0px` corners, single-column `Source Serif 4`, zero photo boxes, zero paywalls, and WCAG 2.2 AA contrast).

---

## Branching & Commit Standards

We follow **GitHub Flow** with atomic **Conventional Commits 1.0.0**:

1. **Branch from up-to-date `main`:**
   - Use descriptive prefixes: `feat/<slug>`, `fix/<slug>`, `refactor/<slug>`, `docs/<slug>`, `test/<slug>`, `chore/<slug>` (include issue number when applicable, e.g., `fix/42-docx-margin`).
2. **Write atomic Conventional Commits:**
   - Format: `<type>(<scope>): <imperative lowercase summary>` (max 72 characters, no trailing period).
   - Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
3. **Merge Strategy:**
   - Rebase feature branches onto `main`, then merge via **semi-linear merge (`--no-ff`)** so individual atomic commits are preserved while recording each feature boundary.

---

## Pre-PR Verification Checklist

Before opening a Pull Request, run every verification gate locally and confirm zero errors:

```bash
# 1. Code formatting (Prettier)
npm run format:check

# 2. Linting (ESLint)
npm run lint

# 3. Strict TypeScript check
npm run typecheck

# 4. Full unit & integration test suite (Vitest)
npm test

# 5. End-to-end desktop & mobile suite (Playwright)
npm run test:e2e

# 6. Production build verification
npm run build
```

For UI or layout changes, verify both desktop (`1440×900`) and mobile (`390×844`) viewports, keyboard navigation (`Tab`, `Escape`), and `@media print` rendering.

---

## License

By contributing to AksaraCV, you agree that your contributions will be licensed under the **GNU Affero General Public License v3.0 (GNU AGPLv3)**. See [LICENSE](./LICENSE).
