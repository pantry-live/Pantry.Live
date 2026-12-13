# Pantry Live — Architecture

This document describes how the app is structured and where data flows. It is
the reference for reviewers and for the project-management skills under
`project-management/skills/`.

## Constraints

- **Static first.** The client is plain ES modules served as files. There is no
  build step, no bundler, and no runtime dependency.
- **Optional backend.** The only server-side code is the Cloudflare Worker that
  relays built-in AI requests. Guest mode and Drive mode work without it.
- **Privacy by default.** No analytics, ads, trackers, or third-party SDKs.
- **Approval-gated changes.** Anything touching storage, OAuth, AI, CSP, or the
  legal policy files follows `AGENTS.md`.

## Runtime modes

| Mode | Source of truth | Fallback | Auth |
| --- | --- | --- | --- |
| Guest | `localStorage` (`pantry.guest.v1`) | none | none |
| Drive | Google Drive `Pantry App/pantry-data.json` | local cache (`pantry.cache.v1.<sub>`) | OAuth access token in `sessionStorage` |

Signing in merges guest recipes into Drive data without overwriting Drive
recipes. Signing out returns to guest mode without deleting the Drive file.

## Module map

| Layer | Files | Responsibility |
| --- | --- | --- |
| Bootstrap | `js/app.js` | Splash, auth gate, tab/screen routing, shared chrome, offline banner, sign-out |
| Views | `js/views/*.js` | Render a tab or screen into a DOM node; return a cleanup function. Tab coordinators compose focused sibling modules (`cooking-*.js`, `brainstorm-*.js`) |
| State | `js/store.js` | Normalization, mutations, guest/Drive persistence, merge, offline retry |
| I/O | `js/drive.js`, `js/auth.js`, `js/ai-auth.js` | Drive API, Google Identity Services (Drive token), AI ID token |
| Domain | `js/recipe.js`, `js/importer.js`, `js/exchange.js`, `js/keywords.js` | Scaling, search, text/ZIP import/export, keyword sorting |
| Content | `js/i18n.js` (barrel), `js/i18n/**`, `js/manual.js`, `legal/*` | UI strings, tutorial/manual, full policy fragments |
| Presentation | `js/ui.js`, `js/recipe-preview.js`, `css/styles.css` | Modals, toasts, escaping, icons, previews, styles |
| Platform | `js/speech.js`, `js/wakelock.js`, `js/zip.js`, `js/unzip.js` | Web Speech, Screen Wake Lock, ZIP read/write |
| Backend | `worker/src/index.js`, `worker/src/quota.js` | AI relay, sign-in validation, rate limit, quota |
| Infra | `_headers`, `manifest.webmanifest`, `config.js` | Security headers (Cloudflare Pages), PWA manifest, runtime config |

Dependency direction is one-way: views → store → I/O. A tab view must not import
another tab view; within one tab the coordinator may compose focused sibling
modules. I/O modules must not import views or the store (the store imports
them).

## Boot and navigation

1. `index.html` loads `config.js`, then Google Identity Services, then
   `js/app.js` as a module.
2. `boot()` detects language, restores an existing session, and either opens the
   app directly (previous session or local data) or shows the splash.
3. `openApp()` initializes the store (guest or Drive) and runs onboarding.
4. Navigation is a small tab/screen switch in `app.js`; each view exports
   `render(container, ctx)` and may return a cleanup function.

## Data flows

### Load

- Guest: read `pantry.guest.v1`, normalize, install state.
- Drive: `drive.loadData()` finds/creates the folder and file, reads JSON.
  The store reconciles Drive data with the local cache by `updatedAt` and pushes
  local data when it is newer. If Drive is unreachable, cached data loads
  offline.

### Mutations and save

- Every mutation updates `state.data`, writes the guest copy immediately, and
  schedules a debounced save.
- Drive saves are debounced, retried on the next change or when the browser
  comes back online, and marked offline on failure. `flush()` writes before
  sign-out or `pagehide`.
- Guest saves write `pantry.guest.v1`; Drive saves write the Drive file and the
  cache.

### Sign-in merge

- Local recipes are added when the same account (or no prior owner) signs in;
  duplicates are skipped by id and normalized title.
- The guest copy is written to `pantry.guest.v1` and `pantry.guest.owner.v1`
  stores the account subject. Drive remains the source of truth afterward.

### Built-in AI

1. `js/ai-auth.js` obtains a Google **ID token** (memory only).
2. `js/brainstorm-api.js` builds a prompt from wizard inputs only (never saved
   recipes or Drive files) and POSTs it to the Worker with the ID token in the
   `Authorization` header.
3. The Worker rate-limits by IP, validates the token with Google, checks the
   tester allowlist, reserves a daily quota slot, and forwards a prompt to
   Gemini.
4. The Worker validates the response against a JSON schema and returns a
   normalized recipe. The client normalizes again.

## Storage and token inventory

| Key | Storage | Purpose | Retention |
| --- | --- | --- | --- |
| `pantry.guest.v1` | `localStorage` | Guest data; also mirrors Drive data locally | Until cleared or storage removed |
| `pantry.guest.owner.v1` | `localStorage` | Account subject that owned the local copy | Until cleared |
| `pantry.cache.v1.<sub>` | `localStorage` | Drive cache per account | Cleared on sign-out/destroy |
| `pantry.session.v1` | `sessionStorage` | Drive access token, expiry, profile | ~1 hour; cleared on session end/sign-out |
| `pantry_session_open` | `sessionStorage` | Marks an app session for splash behavior | Session |
| AI ID token | memory | Built-in AI authentication | ~1 hour, never persisted |

## Security posture

- **CSP** lives in `<meta>` in `index.html` (allows Google GSI, the Worker, and
  Google APIs) and `privacy.html` (self only). A minimal `frame-ancestors`
  policy plus HSTS, `X-Frame-Options`, and `Permissions-Policy` are added by
  `_headers` on Cloudflare Pages. GitHub Pages ignores `_headers`.
- **OAuth scopes**: `openid profile https://www.googleapis.com/auth/drive.file`.
- **Worker controls**: per-IP rate limit, token audience + verified email,
  tester allowlist, prompt length cap, per-account daily quota and attempt
  window, upstream timeout/retry, generic errors, no prompt logging.
- **Rendering**: strings interpolated into HTML must pass through `escapeHtml`
  from `js/ui.js`. See `docs/THREAT-MODEL.md`.

## Data model

`DATA_VERSION = 1`. The canonical shape is normalized in `js/store.js`
(`normalizeData`): `version`, `recipes[]`, `categories`, `subcategories`,
`settings`, `updatedAt`. Recipes are text-only. Category and subcategory
labels migrate to fixed keys via the `js/i18n.js` barrel.

## Testing

Run `npm test` (Node's test runner over `tests/*.test.mjs`) or the loop in
`AGENTS.md`. Tests cover the store, prompts, Brainstorm parsing/errors, quota,
the Worker flow, recipe matching, categories, migration, escaping, i18n
privacy limits, ZIP reader limits, oversized-import rejection, and extracted
cooking/brainstorm helpers. Views, auth, Drive, and E2E are not yet covered.

## Invariants to preserve

- Built-in AI receives wizard inputs only — never saved recipes or Drive files.
- `privacy.html` stays public, unauthenticated, and renderable without the app
  being signed in.
- Full legal text stays in `legal/`, not in `js/i18n.js` or `js/i18n/**`.
- All three locale policy files stay in sync (section IDs, order, effective
  date).
- No new external origin without a CSP change and a policy update.
