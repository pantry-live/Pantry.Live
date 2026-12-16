# Pantry Live — Architecture

How the app is structured and where data flows. Binding privacy/legal rules live
in `AGENTS.md`; agent skills live in `.opencode/skills/`.

## Constraints
- **Static first.** Plain ES modules; no build step, bundler, or runtime dependency.
- **Optional backend.** The Cloudflare Worker relays built-in AI only; guest and
  Drive modes work without it.
- **Privacy by default.** No analytics, ads, trackers, or third-party SDKs.
- **Approval-gated.** Storage, OAuth, AI, CSP, and legal changes follow `AGENTS.md`.

## Runtime modes
| Mode | Source of truth | Fallback | Auth |
| --- | --- | --- | --- |
| Guest | `localStorage` (`pantry.guest.v1`) | none | none |
| Drive | Google Drive `Pantry App/pantry-data.json` | cache (`pantry.cache.v1.<sub>`) | OAuth token in `sessionStorage` |

Signing in merges guest recipes into Drive without overwriting Drive recipes;
signing out returns to guest mode without deleting the Drive file.

## Module map
| Layer | Files | Responsibility |
| --- | --- | --- |
| Bootstrap | `js/app.js` | Splash, auth gate, routing, chrome, offline banner, sign-out |
| Views | `js/views/*.js` | Render a tab/screen; return cleanup. Coordinators compose `cooking-*.js`, `brainstorm-*.js` |
| State | `js/store.js` | Normalization, mutations, guest/Drive persistence, merge, offline retry |
| I/O | `js/drive.js`, `js/auth.js`, `js/ai-auth.js` | Drive API, Google Identity Services (Drive token), AI ID token |
| Domain | `js/recipe.js`, `js/importer.js`, `js/exchange.js`, `js/keywords.js` | Scaling, search, text/ZIP import/export, keyword sorting |
| Content | `js/i18n.js`, `js/i18n/**`, `js/manual.js`, `legal/*` | UI strings, tutorial/manual, full policy fragments |
| Presentation | `js/ui.js`, `js/recipe-preview.js`, `css/styles.css` | Modals, toasts, escaping, icons, previews, styles |
| Platform | `js/speech.js`, `js/wakelock.js`, `js/zip.js`, `js/unzip.js` | Web Speech, Wake Lock, ZIP read/write |
| Backend | `worker/src/index.js`, `worker/src/quota.js` | AI relay, sign-in validation, rate limit, quota |
| Infra | `_headers`, `manifest.webmanifest`, `config.js` | Security headers (Cloudflare Pages), manifest, config |

Dependency direction is one-way: views → store → I/O. Tab views must not import
each other; within a tab the coordinator may compose sibling modules. I/O modules
must not import views or the store (the store imports them).

## Boot and navigation
1. `index.html` loads `config.js`, Google Identity Services, then `js/app.js`.
2. `boot()` detects language, restores a session, and opens the app or splash.
3. `openApp()` initializes the store (guest or Drive) and runs onboarding.
4. Navigation is a tab/screen switch in `app.js`; each view exports
   `render(container, ctx)` and may return a cleanup function.

## Data flows
- **Load:** guest reads `pantry.guest.v1`, normalizes, installs state. Drive calls
  `drive.loadData()` to find/create the folder and file; the store reconciles it
  with the cache by `updatedAt` and pushes local data when newer. Offline falls
  back to cached data.
- **Save:** every mutation updates `state.data`, writes the guest copy immediately,
  and schedules a debounced save. Drive saves retry on change or when online, are
  marked offline on failure, and `flush()` writes before sign-out or `pagehide`.
  Guest saves write `pantry.guest.v1`; Drive saves write the Drive file and cache.
- **Sign-in merge:** local recipes merge when the same account (or no prior owner)
  signs in; duplicates are skipped by id and normalized title.
  `pantry.guest.owner.v1` stores the account subject; Drive stays authoritative.
- **Built-in AI:** `js/ai-auth.js` obtains a Google ID token (memory only).
  `js/brainstorm-api.js` builds a prompt from wizard inputs only (never saved
  recipes or Drive files) and POSTs it with the token in `Authorization`. The
  Worker rate-limits by IP, validates the token, checks the tester allowlist,
  reserves a daily quota slot, forwards to Gemini, validates the response against
  a JSON schema, and returns a normalized recipe (normalized again on the client).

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
- **CSP** lives in `<meta>` in `index.html` (Google GSI, Worker, Google APIs)
  and `privacy.html` (self only). `_headers` adds `frame-ancestors`, HSTS,
  `X-Frame-Options`, and `Permissions-Policy` on Cloudflare Pages.
- **OAuth scopes**: `openid profile https://www.googleapis.com/auth/drive.file`.
- **Worker controls**: per-IP rate limit, token audience + verified email,
  tester allowlist, prompt length cap, per-account daily quota and attempt
  window, upstream timeout/retry, generic errors, no prompt logging.
- **Rendering**: interpolated HTML strings pass through `escapeHtml` in
  `js/ui.js`. See `docs/THREAT-MODEL.md` and the `security-review` skill.

## Frontend
- Views export `render(container, ctx)` and optionally return `cleanup`; the app
  calls it before the next view. Clean up listeners, overlays, wake locks;
  re-render by replacing container content.
- `ctx` is the only navigation surface (`navigate`, `openScreen`, `closeScreen`, `setBack`, `rerender`, `updateChrome`, `showTutorial`, `signOut`).
- Shared UI helpers live in `js/ui.js`; domain helpers in `js/recipe.js`,
  `js/importer.js`, `js/exchange.js`; the store alone mutates persisted data.
- Use `escapeHtml` for interpolated strings; prefer `textContent`/DOM nodes for user
  or AI content; never pass untrusted HTML to `openModal({ body })`.
- `views/cooking.js` and `views/brainstorm.js` are thin coordinators; `js/i18n.js`
  is a barrel. Keep `render`, `reset`, and the barrel stable; one responsibility
  per file, and split further only with approval.
- One stylesheet (`css/styles.css`): component sections, tokens, light/dark themes,
  `prefers-reduced-motion`; avoid inline styles.

## Data model and migration
`DATA_VERSION = 1` in `js/store.js`. Canonical normalized shape:
```json
{
  "version": 1,
  "recipes": [{ "id": "uuid", "title": "string", "category": "fixed key", "subcategory": "string", "ingredients": "one per line", "steps": "one per line", "baseServings": 2, "createdAt": "ISO", "updatedAt": "ISO" }],
  "categories": ["..."], "subcategories": {},
  "settings": { "language": "nl|en|de", "languageConfirmed": false, "welcomeSeen": false, "tutorialSeen": false, "units": "metric|us" },
  "updatedAt": "ISO"
}
```
- Recipes are text-only. `normalizeData` accepts old/missing fields and never throws;
  `migrateCategory`/`migrateSubcategory` map historical labels to keys.
- Shape changes bump `DATA_VERSION`, add a migration and test, and update this doc and the policy if data collected changes; never silently drop user data.

## Internationalization
- Languages: Dutch (`nl`), English (`en`), German (`de`). Dictionaries live in
  `js/i18n/strings.{nl,en,de}.js`, re-exported by the `js/i18n.js` barrel.
- Add every new string to all three dictionaries with the same key path and
  identical placeholders (`{count}`, `{current}`, `{total}`, `{name}`, …); use
  `t("namespace.key")`. Do not auto-translate recipe content.
- Never add full legal text to `js/i18n.js` or `js/i18n/**` (see `AGENTS.md`).
- Category/subcategory labels are fixed keys; use `CATEGORY_KEYS`,
  `categoryLabel`, `subcategoryLabel`, and the `migrate*` helpers.
- Voice commands live in `VOICE_COMMANDS` / `BACK_COMMANDS` for all languages.
- Keep UI text translated; do not hard-code strings in views.

## Accessibility and UX
- Dialogs use `openModal` in `js/ui.js`: focus trap, focus restore, Escape close
  (when closable), scroll lock. Give dialogs an accessible name; no stacked traps.
- Interactive elements are keyboard reachable and operable; cooking mode supports
  arrow keys and Escape. Use real buttons/links, not clickable `div`s.
- Use `aria-pressed` for toggles, `aria-current` for navigation, and
  `role="status"`/`aria-live` for toasts and progress. Label form inputs.
- Respect `prefers-reduced-motion`, keep focus visible, and support light/dark
  tokens. Respect safe-area insets; keep focused fields visible above the
  keyboard; tap targets large enough and clear of the tab bar.
- Manual checks: modal keyboard open/close, tab order, reduced motion, 320 px
  width + soft keyboard, cooking mode tap/arrows/voice. Do not claim full WCAG
  compliance without an audit.

## Invariants
- No framework, bundler, or runtime dependency; navigation stays a tab/screen switch.
- Built-in AI receives wizard inputs only — never saved recipes or Drive files.
- `privacy.html` stays public, unauthenticated, and renderable while signed out.
- Full legal text stays in `legal/`; all three locale files stay in sync.
- No new external origin without a CSP change and a policy update.
- Verification and tests: see `.opencode/skills/pantry-workflow/SKILL.md`.
