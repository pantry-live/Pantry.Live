# Pantry Live — Codebase State Report

**Audience:** Claude (and any agent) reviewing this repository to tailor the
project-management skill suite.
**Date:** 2026-12-13
**Git:** clean at start; this pass adds uncommitted files (nothing was committed
or pushed).
**Test result:** 115 passed, 0 failed (`npm test`).

This report is the factual baseline. Use it together with `AGENTS.md`,
`docs/ARCHITECTURE.md`, `docs/THREAT-MODEL.md`, and the skills under
`project-management/skills/`.

---

## 1. Executive snapshot

| Aspect | State |
| --- | --- |
| Stack | Vanilla ES modules, no framework, no build, zero runtime deps |
| Client LOC | ~9,700 |
| Backend | One Cloudflare Worker (AI relay + quota) |
| Modes | Guest (`localStorage`) and Drive (Google Drive + local cache) |
| Privacy posture | Strong (no trackers, strict CSP, least-privilege OAuth, data minimization) |
| Overall rating | B+ / 7.6 (pre-change); now slightly higher after headers, config, tests, docs |
| Main weakness | No view/auth/Drive/importer integration tests; hosting headers need Pages follow-through |
| Test suite | 115 tests across 16 files, all passing |

**Decisions locked this pass**

1. **Host:** Cloudflare Pages (for real HTTP security headers).
2. **P1:** execute the three module splits; low-risk items first.
3. **PWA:** manifest only; no service worker yet.
4. **Skills location:** `project-management/skills/`, registered in
   `opencode.json`.

---

## 2. What changed in this pass

### New files

| File | Why |
| --- | --- |
| `_headers` | Cloudflare Pages headers: `frame-ancestors`, `X-Frame-Options`, HSTS, `Permissions-Policy`, COOP/CORP, manifest MIME. GitHub Pages ignores it. |
| `manifest.webmanifest` | PWA installability (name, icons, standalone, theme). |
| `package.json` | Scripts only (`test`, `serve`), `type: module`, Node ≥20. No dependencies. |
| `.github/workflows/ci.yml` | Runs `npm test` on push/PR. Inactive until the user pushes. |
| `docs/ARCHITECTURE.md` | Module map, data flows, storage/token inventory, security posture, invariants. |
| `docs/THREAT-MODEL.md` | Assets, actors, threats/mitigations, residual risks, review triggers, verification commands. |
| `opencode.json` | Registers `project-management/skills` via `skills.paths`. |
| `project-management/README.md` | Suite index and approval policy. |
| `project-management/skills/*/SKILL.md` | 11 skills (see §7). |
| `project-management/CODEBASE-STATE-REPORT.md` | This report. |
| `js/i18n/**` | `state`, `translate`, `categories`, `content`, `strings`, and `strings.{nl,en,de}`; `js/i18n.js` stays a barrel. |
| `js/views/cooking-*.js` | `shared`, `list`, `detail`, `form`, `overlay`; `cooking.js` is a thin coordinator. |
| `js/views/brainstorm-*.js` | `state`, `home`, `wizard`, `prompt-view`, `run`, `result`; `brainstorm.js` is a thin coordinator. |
| `tests/{cooking,brainstorm}-split.test.mjs` | Pure-function coverage for extracted cooking/brainstorm helpers. |

### Edited files

| File | Change |
| --- | --- |
| `index.html` | Added `<link rel="manifest">` and `apple-mobile-web-app-title`. |
| `config.js` | Added `workerUrl` (single source of truth for the Worker endpoint). |
| `js/auth.js` | `getConfig()` now exposes `workerUrl` and uses `globalThis.window?.PANTRY_CONFIG` (Node-safe). |
| `js/brainstorm-api.js` | Uses `getConfig().workerUrl` instead of a hardcoded constant; imports `getConfig`. |
| `README.md` | Test command, `workerUrl` config, Cloudflare Pages note, daily limit corrected to 20. |
| `AGENTS.md` | Test step no longer claims there is no `package.json`; §1.1 now covers `js/i18n/**`. |
| `privacy.html` | No-JS fallback links directly to the three legal files. |
| `js/unzip.js`, `js/importer.js` | ZIP/import size limits and encrypted/malformed rejection. |
| `js/ai-auth.js`, `js/auth.js`, `js/app.js` | AI-init retry reset, sign-in timeout, dead header reference removed. |
| `js/i18n.js`, `js/views/cooking.js`, `js/views/brainstorm.js` | Now thin barrels/coordinators over the extracted modules. |

### Verification

- `npm test` → 115 pass, 0 fail (no warnings after adding `type: module`).
- `package.json`, `opencode.json`, `manifest.webmanifest` parse as valid JSON.
- Manifest link present in `index.html:31`.
- Worker URL resolves through `getConfig()` (`brainstorm-api.js:163`).

---

## 3. Architecture state

Canonical detail: `docs/ARCHITECTURE.md`.

- **Bootstrap:** `js/app.js` — splash, auth gate, tab/screen routing, chrome,
  offline banner, sign-out.
- **Views:** `js/views/*.js` — `render(container, ctx)`, optional cleanup.
- **State:** `js/store.js` — normalization, mutations, guest/Drive persistence,
  merge, debounced retry.
- **I/O:** `js/drive.js`, `js/auth.js`, `js/ai-auth.js`.
- **Backend:** `worker/src/index.js` (relay, validation, quota) and
  `worker/src/quota.js` (Durable Object).
- **Invariants:** views → store → I/O one-way; no view imports another view;
  AI receives wizard inputs only; `privacy.html` stays public; legal text stays
  in `legal/`; three locale files stay in sync.

---

## 4. Privacy and security state

### Strengths

- Strict CSP in `index.html` and `privacy.html`; no analytics/ads/trackers;
  self-hosted fonts.
- OAuth scopes: `openid profile drive.file`.
- Drive token in `sessionStorage` (short-lived); AI ID token memory-only.
- Worker: IP rate limit → token validation (`aud`, `email_verified`) → tester
  allowlist → prompt cap → per-account daily quota + attempt window → upstream
  timeout/retry → generic errors.
- Consistent `escapeHtml` at documented HTML sinks.
- `GEMINI_API_KEY` only in Worker env.

### Improvements added this pass

- `_headers` for Cloudflare Pages adds `frame-ancestors 'none'`,
  `X-Frame-Options: DENY`, HSTS, `Permissions-Policy`, and
  `Cross-Origin-Opener-Policy: same-origin-allow-popups` (popup-safe for GIS).
- Config no longer hardcodes the Worker URL in two places.
- `privacy.html` now has a `<noscript>` fallback that links directly to the
  three static legal files (full text stays in `legal/`).
- ZIP import is bounded: 25 MB archive, 500 entries, 2 MB per entry, 10 MB
  total, encrypted/malformed archives rejected, and deflate output is
  size-checked while streaming.
- AI sign-in no longer caches a failed Google Identity Services init; the next
  attempt can retry.
- Drive sign-in now times out after 90 seconds with `auth_timeout`.
- Removed the dead `elements.headerBack` reference.

### Open risks (not fixed this pass)

| Severity | Issue | Location |
| --- | --- | --- |
| Medium | Sign-out leaves Drive data mirrored under `pantry.guest.v1` | `js/store.js` |
| Low | CORS fallback returns the first allowed origin for unknown origins | `worker/src/index.js` |
| Low | Worker returns upstream `candidates` to the browser | `worker/src/index.js` |

**User action required for P0.1:** connect the repo to Cloudflare Pages and point
`pantrycooking.app` DNS at it. The `_headers` file does nothing on GitHub Pages.
No OAuth origin change is needed if the domain stays the same.

---

## 5. Complexity state

| File | Lines | Note |
| --- | --- | --- |
| `js/views/cooking-list.js` | 532 | List, search, filters, selection, bulk actions, share/export |
| `js/views/brainstorm-wizard.js` | 522 | Wizard steps, validation, country data |
| `js/i18n/strings.{nl,en,de}.js` | 452 each | Three dictionaries |
| `js/views/cooking-form.js` | 408 | Recipe form + paste import |
| `js/views/cooking-overlay.js` | 389 | Cooking overlay, speech, wake lock |
| `js/views/cooking.js` | 322 | Thin coordinator: state, paint, routing, delegation |
| `js/views/brainstorm-result.js` | 302 | Loading, error, result, retry UI |
| `js/views/brainstorm.js` | 166 | Thin coordinator: session notice, re-render, context wiring |
| `js/store.js` | 752 | Acceptable; monitor |
| `css/styles.css` | 3,051 | Single stylesheet |

The module split is **executed**: coordinators stay thin and each focused module
has one responsibility. No behavior, storage, OAuth, AI-prompt, or legal changes
were combined with the split. Further splitting needs approval.

---

## 6. Test state

- 115 tests, 16 files, all passing via `npm test`.
- Covered: store bulk save, migration, categories, recipe matching, prompt
  building, Brainstorm API/errors, quota, Worker flow, escaping, i18n privacy,
  cooking item building, wizard validation, ZIP limits, oversized-import
  rejection.
- Not covered: views/DOM, auth expiry/restore, Drive 404/retry, importer/ZIP
  integration, speech, exchange round-trip, E2E.
- CI workflow added; runs only after the user pushes.

---

## 7. Skill suite (for Claude to review and refine)

Location: `project-management/skills/<name>/SKILL.md`. Loaded by opencode via
`opencode.json` → `skills.paths`. Restart opencode after config changes.

Suite entry point: `project-management/GUARDRAILS.md` (indexes the canonical
root `AGENTS.md`; the suite is Pantry-specific). Module split executed for
`cooking.js`, `brainstorm.js`, and `i18n.js`; coordinators stay thin.

| Skill | Purpose | Primary repo anchors |
| --- | --- | --- |
| `task-workflow` | Plan, track, keep changes small; approval before git/deploy | `AGENTS.md`, this report |
| `sdlc-guardrails` | Operating rules: budgets, no deps, escalation gates | `AGENTS.md`, `docs/` |
| `privacy-compliance` | AGENTS §1–3 verification routine | `legal/`, `privacy.html`, `js/store.js`, `js/auth.js`, `worker/` |
| `security-review` | XSS, CSP, OAuth, tokens, Worker, import/secret checks | `js/ui.js`, `index.html`, `_headers`, `worker/src/index.js` |
| `testing-strategy` | Commands, required tests, gaps, manual checks | `tests/`, `package.json`, CI |
| `frontend-architecture` | Layering, safe rendering, lifecycle, module layout | `js/app.js`, `js/views/`, `js/ui.js` |
| `data-model-migration` | Schema, storage keys, merge, migrations | `js/store.js`, `js/i18n/**` |
| `i18n` | Three-language completeness, no legal text, placeholders | `js/i18n/**`, `tests/i18n-*.test.mjs` |
| `release-deploy` | Pages/Worker preflight, config sync, approval gate | `_headers`, `config.js`, `worker/wrangler.toml` |
| `accessibility-ux` | Focus, ARIA, keyboard, reduced motion, mobile | `js/ui.js`, `js/views/`, `css/styles.css` |
| `definition-of-done` | Single completion checklist with evidence | all of the above |

**Tailoring notes for Claude**

- Keep `AGENTS.md` authoritative; skills should reference it, not duplicate it.
- Preserve the "never commit/push/deploy without approval" rule in every skill
  that touches delivery.
- Add executable scripts (shell or Node) for the privacy sync check and secret
  scan if you want them enforced beyond prose.
- Consider a lightweight performance/budget check script; keep it optional.
- If Claude Code is used, it reads the same `SKILL.md` format; point it at this
  folder (or symlink `.claude/skills` → `../project-management/skills`), but
  leave that decision to the user.

---

## 8. Open items requiring the user's decision

1. **P0.1 follow-through:** connect Cloudflare Pages, move DNS, confirm headers.
2. **Sign-out mirror:** decide whether signing out should also clear the local
   Drive mirror under `pantry.guest.v1`.
3. **P1:** module split executed for cooking, brainstorm, and i18n; verifier
   passed. Further splitting needs approval.
4. **P2.12 deferred:** service worker (offline app shell), if wanted.
5. **Approve or remove CI workflow** (it activates on the next push).
6. **Commit/push/PR** — not performed; propose and wait.

Resolved this pass: P0.2 (No-JS legal links), P0.3 (ZIP limits), P0.4
(AI-init retry, sign-in timeout, dead header reference), P1 module split
(cooking, brainstorm, i18n; 115 tests).

---

## 9. How to use the suite

1. Restart opencode so `opencode.json` and the skills load.
2. Start a task with `task-workflow`.
3. Load `privacy-compliance` / `security-review` when the change triggers them.
4. Finish with `definition-of-done`.
5. For delivery, use `release-deploy` and stop at the approval gate.

## 10. Verification commands

```sh
npm test
for f in legal/privacy-en.html legal/privacy-nl.html legal/privacy-de.html; do
  echo "$f"; grep -o 'section id="[^"]*"' "$f"
done
node -e "JSON.parse(require('fs').readFileSync('manifest.webmanifest','utf8'))"
grep -n "_headers\|frame-ancestors" _headers
```
