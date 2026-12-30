# Pantry Live — Architecture

How the app is structured and where data flows. Binding privacy/legal rules live
in `AGENTS.md`; agent skills live in `.opencode/skills/`.

## Constraints
- **Static first.** Plain ES modules; no build step, bundler, or CDN-loaded runtime
  dependency. The only vendored library is the pinned Supabase SDK under
  `vendor/supabase-js/` (see `docs/adr/0001-vendored-supabase-sdk.md`).
- **Optional backends.** Supabase (Auth + Postgres) provides optional Pantry
  accounts; the Cloudflare Worker relays built-in AI only. Guest/local mode works
  without either; the Supabase SDK is lazy-loaded only when
  `supabaseUrl`/`supabaseAnonKey` are configured.
- **Privacy by default.** No analytics, ads, or trackers; only documented
  processors (Supabase, Google, Cloudflare) and CSP origins.
- **Approval-gated.** Storage, OAuth, AI, CSP, and legal changes follow `AGENTS.md`.

## Runtime modes
| Mode | Source of truth | Fallback | Auth |
| --- | --- | --- | --- |
| Guest | `localStorage` (`pantry.guest.v1`) | none | none |
| Pantry account | Supabase `public.pantry_data` row per user | cache (`pantry.cache.v1.<user-id>`) | Google via Supabase Auth (PKCE); SDK session in `localStorage` |

New Pantry accounts are gated by the Supabase **Before User Created** Postgres
hook `public.before_user_created_hook`, which checks the email against
`private.signup_allowlist`. The table starts empty, is not exposed through the
Data API, and is read only by the security-definer hook; only
`supabase_auth_admin` can execute it. If the email is not listed, Supabase
refuses sign-up and no `auth.users` or `pantry_data` row is created.

Signing in to a Pantry account merges guest recipes (same account or no prior
owner) without overwriting account recipes. For a new account, completed guest
onboarding and UI preferences are adopted and saved; existing account settings
win. The guest copy is cleared after the merged document saves successfully;
account data is never mirrored into guest storage. Signing out clears the
Supabase session and per-account cache and returns to local mode without
deleting the account row. Google Drive sync has been removed; text and ZIP
import/export remain the manual transfer path.

## Module map
| Layer | Files | Responsibility |
| --- | --- | --- |
| Bootstrap | `js/app.js`, `js/startup.js` | Splash/session start decision, routing, chrome, offline banner, sign-out |
| Views | `js/views/*.js` | Render a tab/screen; return cleanup. Coordinators compose `cooking-*.js`, `brainstorm-*.js` |
| State | `js/store.js` | Normalization, mutations, guest/Supabase persistence, merge, offline retry |
| I/O | `js/supabase.js`, `js/auth.js`, `js/ai-auth.js` | Supabase Auth/PostgREST, public config helpers, Google Identity Services (AI ID token) |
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
1. `index.html` loads `config.js`, Google Identity Services (for built-in AI
   sign-in), then `js/app.js`.
2. `boot()` detects language, consumes any OAuth redirect error from the URL,
   and restores a session asynchronously, preferring Supabase when configured.
   An active Supabase session opens the app directly even on a cold start.
   Otherwise the app opens directly in guest mode only when this tab was already
   open and has local data; all other cases show the splash. Allowlist
   rejections are shown as a localized warning/toast.
3. `openApp(profile, mode)` initializes the store (guest or Supabase) and runs
   onboarding. Supabase Auth redirects back to the current page.
4. Navigation is a tab/screen switch in `app.js`; each view exports
   `render(container, ctx)` and may return a cleanup function.

## Data flows
- **Load:** guest reads `pantry.guest.v1`, normalizes, installs state. Supabase
  reads the user's `pantry_data` row (RLS `auth.uid() = user_id`); the store
  reconciles it with that user's cache by `updatedAt` and pushes the cache when
  newer. If the remote load fails and a cache exists, cached data is used and
  marked offline.
- **Save:** every mutation updates `state.data` and schedules a debounced save.
  Guest mutations write `pantry.guest.v1` immediately; Supabase mutations write
  only the per-account cache and upsert `{ user_id, data }`. Supabase saves retry
  on change or when online, are marked offline on transient failure, and
  `flush()` writes before sign-out or `pagehide`. Documents over 2 MiB serialized
  JSON are rejected client-side and by the database.
- **Sign-in merge:** local guest recipes merge when the same account (or no prior
  owner) signs in; duplicates are skipped by id and normalized title.
  `pantry.guest.owner.v1` stores the account subject (Supabase user id, or a
  legacy Google subject from earlier builds) so guest data is not mixed between
  accounts. The Supabase row stays authoritative in account mode; guest data is
  cleared only after the merged save succeeds.
- **Sign-out:** saves pending changes (with confirmation if the save fails),
  signs out device-locally, clears the per-account cache, and opens a fresh guest
  session. The Supabase row is kept.
- **Account deletion:** `supabase.deleteAccount()` calls the `delete_my_account`
  RPC (deletes the caller's `auth.users` row; `pantry_data` cascades), signs out,
  and the profile view clears local cache and guest data.
- **Built-in AI:** `js/ai-auth.js` obtains a Google ID token (memory only).
  `js/brainstorm-api.js` builds a prompt from wizard inputs only (never saved
  recipes or Pantry account data) and POSTs it with the token in `Authorization`.
  The Worker rate-limits by IP, validates the token, checks the tester allowlist,
  reserves a daily quota slot, forwards to Gemini, validates the response against
  a JSON schema, and returns a normalized recipe (normalized again on the client).

## Storage and token inventory
| Key | Storage | Purpose | Retention |
| --- | --- | --- | --- |
| `pantry.guest.v1` | `localStorage` | Guest working data when signed out | Cleared after successful account merge, data deletion, or storage removal |
| `pantry.guest.owner.v1` | `localStorage` | Account subject that owned the local guest copy (merge guard) | Cleared on data/account deletion or storage removal |
| `pantry.cache.v1.<account-id>` | `localStorage` | Supabase per-account local cache | Cleared on sign-out/destroy/account deletion |
| `sb-mpqasknhpcmpbehpegnu-auth-token` | `localStorage` | Supabase session (access/refresh token, expiry, user) | Until sign-out/expiry/cleared |
| `sb-mpqasknhpcmpbehpegnu-auth-token-code-verifier` (and derived PKCE flow keys) | `localStorage` | Temporary Supabase PKCE verifier | Removed after sign-in attempt |
| `pantry_session_open` | `sessionStorage` | Marks an app session for splash behavior | Session |
| AI ID token | memory | Built-in AI authentication | ~1 hour, never persisted |

## Security posture
- **CSP** lives in `<meta>` in `index.html` (Google GSI, Worker, Supabase project
  origin) and `privacy.html` (self + Supabase origin, same `script-src 'self'`).
  `_headers` adds `frame-ancestors`, HSTS, `X-Frame-Options`, and
  `Permissions-Policy` on Cloudflare Pages.
- **OAuth clients and scopes**: two Google Cloud Web clients are used: one for
  Supabase Auth (callback URL; basic `openid`/`email`/`profile`) and one for
  Google Identity Services (JavaScript origins; ID token only for built-in AI).
  No Drive scope is configured; Drive sync has been removed.
- **Supabase controls**: RLS on `pantry_data` for `select/insert/update/delete`
  with `auth.uid() = user_id`; `updated_at` trigger; `data` must be a JSON object
  of at most 2 MiB serialized; account deletion only via authenticated
  `delete_my_account()` RPC (execute revoked from `public`/`anon`); helper
  function execute privileges revoked; new sign-ups gated by the
  `before_user_created_hook` allowlist (table in `private`, no API grants);
  publishable key only in `config.js`; no service-role key in the client.
- **Import limits**: archives up to 5 MiB, 500 entries, 512 KiB per entry, 1.5 MiB
  total uncompressed, and 300 recipes per import.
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
- Built-in AI receives wizard inputs only — never saved recipes or Pantry account
  data.
- Supabase rows and caches stay per-user; the owner guard prevents merging local
  data across different accounts, and account data is never mirrored into guest
  storage.
- `privacy.html` stays public, unauthenticated, and renderable while signed out.
- Full legal text stays in `legal/`; all three locale files stay in sync.
- No new external origin without a CSP change and a policy update.
- Verification and tests: see `.opencode/skills/pantry-workflow/SKILL.md`.
