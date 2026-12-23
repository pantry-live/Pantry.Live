# Pantry Live — Architecture

How the app is structured and where data flows. Binding privacy/legal rules live
in `AGENTS.md`; agent skills live in `.opencode/skills/`.

## Constraints
- **Static first.** Plain ES modules; no build step, bundler, or CDN-loaded runtime
  dependency. The only vendored library is the pinned Supabase SDK under
  `vendor/supabase-js/` (see `docs/adr/0001-vendored-supabase-sdk.md`).
- **Optional backends.** Supabase (Auth + Postgres) provides optional Pantry
  accounts; the Cloudflare Worker relays built-in AI only. Guest, local mode, and
  Drive mode work without the Worker; the Supabase SDK is lazy-loaded only when
  `supabaseUrl`/`supabaseAnonKey` are configured.
- **Privacy by default.** No analytics, ads, or trackers; only documented
  processors (Supabase, Google, Cloudflare) and CSP origins.
- **Approval-gated.** Storage, OAuth, AI, CSP, and legal changes follow `AGENTS.md`.

## Runtime modes
| Mode | Source of truth | Fallback | Auth |
| --- | --- | --- | --- |
| Guest | `localStorage` (`pantry.guest.v1`) | none | none |
| Pantry account | Supabase `public.pantry_data` row per user | cache (`pantry.cache.v1.<user-id>`) | Google via Supabase Auth (PKCE); SDK session in `localStorage` |
| Drive (transitional) | Google Drive `Pantry App/pantry-data.json` | cache (`pantry.cache.v1.<sub>`) | OAuth token in `sessionStorage` |

Signing in to a Pantry account merges guest recipes (same account or no prior
owner) without overwriting account recipes; signing out returns to local mode
without deleting the account row. Drive mode remains available during the
transition; its "Move to a Pantry account" action reads the Drive file through
Drive mode, merges it into Supabase, and never modifies or deletes the Drive
file. Signing in merges guest recipes into Drive without overwriting Drive
recipes; signing out returns to guest mode without deleting the Drive file.

## Module map
| Layer | Files | Responsibility |
| --- | --- | --- |
| Bootstrap | `js/app.js` | Splash, session restore, routing, chrome, offline banner, sign-out |
| Views | `js/views/*.js` | Render a tab/screen; return cleanup. Coordinators compose `cooking-*.js`, `brainstorm-*.js` |
| State | `js/store.js` | Normalization, mutations, guest/Supabase/Drive persistence, merge, offline retry |
| I/O | `js/supabase.js`, `js/drive.js`, `js/auth.js`, `js/ai-auth.js` | Supabase Auth/PostgREST, Drive API, Google Identity Services (Drive token), AI ID token |
| Domain | `js/recipe.js`, `js/importer.js`, `js/exchange.js`, `js/keywords.js` | Scaling, search, text/ZIP import/export, keyword sorting |
| Content | `js/i18n.js`, `js/i18n/**`, `js/manual.js`, `legal/*` | UI strings, tutorial/manual, full policy fragments |
| Presentation | `js/ui.js`, `js/recipe-preview.js`, `css/styles.css` | Modals, toasts, escaping, icons, previews, styles |
| Platform | `js/speech.js`, `js/wakelock.js`, `js/zip.js`, `js/unzip.js` | Web Speech, Wake Lock, ZIP read/write |
| Backend | `worker/src/index.js`, `worker/src/quota.js` | AI relay, sign-in validation, rate limit, quota |
| Supabase | `supabase/migrations/*.sql`, `vendor/supabase-js/` | `pantry_data` table, RLS, account deletion RPC, pinned SDK |
| Infra | `_headers`, `manifest.webmanifest`, `config.js` | Security headers (Cloudflare Pages), manifest, config |

Dependency direction is one-way: views → store → I/O. Tab views must not import
each other; within a tab the coordinator may compose sibling modules. I/O modules
must not import views or the store (the store imports them).

## Boot and navigation
1. `index.html` loads `config.js`, Google Identity Services, then `js/app.js`.
2. `boot()` detects language and restores a session asynchronously, preferring a
   Supabase session when configured, then Drive, then guest. It opens the app
   when this tab was already open, otherwise it shows the splash.
3. `openApp(profile, mode)` initializes the store (guest, Supabase, or Drive) and
   runs onboarding. Supabase Auth redirects back to the current page; a pending
   sessionStorage intent (`signin` or `import-drive`, 10-minute TTL) is consumed
   during store init and reported as a toast.
4. Navigation is a tab/screen switch in `app.js`; each view exports
   `render(container, ctx)` and may return a cleanup function.

## Data flows
- **Load:** guest reads `pantry.guest.v1`, normalizes, installs state. Supabase
  reads the user's `pantry_data` row (RLS `auth.uid() = user_id`); the store
  reconciles it with that user's cache by `updatedAt` and pushes the cache when
  newer. If the remote load fails, cached data is used and marked offline. Drive
  calls `drive.loadData()` to find/create the folder and file; the store
  reconciles it with the cache by `updatedAt` and pushes local data when newer.
- **Save:** every mutation updates `state.data`, writes the guest copy immediately,
  and schedules a debounced save. Supabase saves upsert `{ user_id, data }` and
  Drive saves write the Drive file; both write the per-account cache, retry on
  change or when online, are marked offline on failure, and `flush()` writes
  before sign-out or `pagehide`.
- **Sign-in merge:** local recipes merge when the same account (or no prior owner)
  signs in; duplicates are skipped by id and normalized title.
  `pantry.guest.owner.v1` stores the account subject (Supabase user id, or a
  Google subject for legacy/local Drive data) so guest data is not mixed between
  accounts. Drive stays authoritative in Drive mode; Supabase row stays
  authoritative in Supabase mode.
- **Drive import:** the Drive-mode "Move to a Pantry account" button flushes the
  Drive save, starts Supabase Google OAuth with the `import-drive` intent, then
  reads the existing Drive file through `drive.readExistingData()` (GET only),
  verifies the Google subject matches, merges, and upserts. The Drive file is
  never modified or deleted.
- **Account deletion:** `supabase.deleteAccount()` calls the `delete_my_account`
  RPC (deletes the caller's `auth.users` row; `pantry_data` cascades), signs out,
  and the profile view clears local data.
- **Built-in AI:** `js/ai-auth.js` obtains a Google ID token (memory only).
  `js/brainstorm-api.js` builds a prompt from wizard inputs only (never saved
  recipes or Drive files) and POSTs it with the token in `Authorization`. The
  Worker rate-limits by IP, validates the token, checks the tester allowlist,
  reserves a daily quota slot, forwards to Gemini, validates the response against
  a JSON schema, and returns a normalized recipe (normalized again on the client).

## Storage and token inventory
| Key | Storage | Purpose | Retention |
| --- | --- | --- | --- |
| `pantry.guest.v1` | `localStorage` | Guest data; also mirrors Supabase/Drive data locally | Until cleared or storage removed |
| `pantry.guest.owner.v1` | `localStorage` | Account subject that owned the local copy | Until cleared |
| `pantry.cache.v1.<account-id>` | `localStorage` | Supabase or Drive cache per account | Cleared on sign-out/destroy/account deletion |
| `sb-mpqasknhpcmpbehpegnu-auth-token` | `localStorage` | Supabase session (access/refresh token, expiry, user) | Until sign-out/expiry/cleared |
| `sb-mpqasknhpcmpbehpegnu-auth-token-code-verifier` (and derived PKCE flow keys) | `localStorage` | Temporary Supabase PKCE verifier | Removed after sign-in attempt |
| `pantry.session.v1` | `sessionStorage` | Drive access token, expiry, profile | ~1 hour; cleared on session end/sign-out |
| `pantry.supabase.intent.v1` | `sessionStorage` | Pending Supabase sign-in intent + timestamp | 10-minute TTL; consumed/cleared |
| `pantry_session_open` | `sessionStorage` | Marks an app session for splash behavior | Session |
| AI ID token | memory | Built-in AI authentication | ~1 hour, never persisted |

## Security posture
- **CSP** lives in `<meta>` in `index.html` (Google GSI, Worker, Google APIs,
  Supabase project origin) and `privacy.html` (self + Supabase origin, same
  `script-src 'self'`). `_headers` adds `frame-ancestors`, HSTS,
  `X-Frame-Options`, and `Permissions-Policy` on Cloudflare Pages.
- **OAuth scopes**: Supabase Google sign-in uses basic profile/email; Drive mode
  uses `openid profile https://www.googleapis.com/auth/drive.file`.
- **Supabase controls**: RLS on `pantry_data` for `select/insert/update/delete`
  with `auth.uid() = user_id`; `updated_at` trigger; account deletion only via
  authenticated `delete_my_account()` RPC (execute revoked from `public`/`anon`);
  publishable key only in `config.js`; no service-role key in the client.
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
- No framework, bundler, or CDN-loaded runtime dependency; navigation stays a
  tab/screen switch. The pinned, checksummed Supabase SDK in `vendor/supabase-js/`
  is the only vendored exception (ADR 0001).
- Built-in AI receives wizard inputs only — never saved recipes, Pantry account
  data, or Drive files.
- Supabase rows and caches stay per-user; the owner guard prevents merging local
  data across different accounts.
- `privacy.html` stays public, unauthenticated, and renderable while signed out.
- Full legal text stays in `legal/`; all three locale files stay in sync.
- No new external origin without a CSP change and a policy update.
- Verification and tests: see `.opencode/skills/pantry-workflow/SKILL.md`.
