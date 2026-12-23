# Spec: Pantry Live — Supabase backend (Phase 1)

## One-line purpose
Replace Google Drive sync with a Pantry-operated Supabase backend (Google
sign-in + per-user Postgres storage) without breaking the current working app.

## Status
- Phase 1 scope approved: Supabase Auth (Google only) + Postgres/RLS.
- Phase 2 (AI relay + quota to a Supabase Edge Function) is a later release.
- Branch: `feat/supabase-phase1`. `main` stays untouched and working.

## Users
Existing Pantry users (guest/local and Drive) and new users of the static
web/PWA app.

## Must-have behaviours
1. Guest/local mode keeps working exactly as today; the app behaves as today
   when Supabase config is absent (feature flag).
2. Sign in with Google through Supabase; the session persists and refreshes
   across visits; sign out clears the session.
3. Recipes and settings are stored per user in Supabase with RLS; local cache
   stays the working copy (debounced save, offline retry, flush on sign-out).
4. Guest recipes merge into the signed-in account on first sign-in (same
   dedupe rules as today); the owner guard prevents mixing accounts.
5. Drive mode gets a "Move to Supabase" button that merges the loaded Drive
   data into the signed-in Supabase account and shows a summary; the Drive
   file is never modified or deleted.
6. Signed-in users can delete their account and all Supabase data.
7. Privacy policy (en/nl/de), CSP, architecture/threat docs, and tests are
   updated before release.

## Inputs and outputs
- Input: user actions (recipes, settings, language/units), sign-in via Google.
- Output: `pantry_data` row per user: `user_id uuid PK (auth.users)`,
  `data jsonb` (same shape as the `DATA_VERSION = 1` document),
  `updated_at timestamptz`. RLS: `auth.uid() = user_id`.
- Local copies stay: `pantry.guest.v1`, `pantry.guest.owner.v1`, and a Supabase
  cache key per user. The Supabase SDK session storage key is documented in
  the policy.

## Edge cases and rules
- Merge skips duplicates by `id` and lowercased title, like today.
- Local data merges only when the same account (or no prior owner) signs in.
- Offline/network failures keep local data, mark offline, retry on reconnect.
- Drive import requires being in Drive mode once (the Drive token is per user).
- Never auto-delete the Drive file; keep it as backup.
- No service-role key in the client or repo; the anon key is public.
- Full legal text stays in `legal/`; UI strings only in `js/i18n/**`.
- Keep the Cloudflare Worker untouched in Phase 1.

## What "done" looks like
- [ ] Google sign-in works from `localhost:8002` and the production host.
- [ ] Recipes sync across two devices/browsers for the same account.
- [ ] Guest data and Drive data both import into Supabase without duplicates.
- [ ] Offline edits survive and retry; sign-out/sign-in restores data.
- [ ] Delete account removes the Supabase user and their data.
- [ ] `npm test` passes, including privacy tests.
- [ ] Privacy files in sync (same section IDs/order, same Effective Date).

## Out of scope (Later list)
- Apple Sign-In and email + password (including SMTP/confirmation/reset).
- OAuth account linking across providers.
- Phase 2: AI relay + quota to a Supabase Edge Function; retire the Cloudflare
  Worker.
- Retiring Drive mode/code/scopes (separate cleanup after verification).
- Normalized per-recipe tables, sharing, real-time collaboration.

## Assumptions
- One Pantry-operated Supabase project in an EU region.
- A single JSONB document per user mirrors today's Drive model
  (last-write-wins).
- Vendor a pinned `@supabase/supabase-js` ESM build under `vendor/`; this
  updates the "no runtime dependency" invariant in `docs/ARCHITECTURE.md` and
  needs a short ADR (approved in the plan).
- The SDK persists the session in `localStorage`; disclosed in the policy.
- Work on the feature branch; `main` and unrelated dirty skill files untouched.

## Stack
Static zero-build frontend unchanged; Supabase Auth (Google, PKCE) + Postgres +
RLS; SQL migrations in `supabase/migrations/`; vendored pinned SDK; existing
Cloudflare Worker untouched in Phase 1.

## How it is checked
- Automated: `npm test` (new store/auth tests use a fake Supabase transport).
- Privacy: section-ID/Effective-Date sync check across `legal/privacy-*.html`.
- Security: CSP origins match config; secret scan; `privacy.html` public.
- Manual: guest, Google sign-in, cross-device sync, offline, Drive import,
  sign-out, delete account, all three languages.

## Drive → Supabase migration flow
1. The user opens Drive mode as today and taps "Move to Supabase".
2. The user signs in with Google through Supabase (same Google account).
3. The app reads the already-loaded Drive data, normalizes it, merges it into
   the user's Supabase `pantry_data` row (dedupe by id/title), and upserts.
4. Show a summary (imported / skipped). The Drive file remains untouched as a
   backup.
5. Guest data follows the existing first-sign-in merge path (no Drive step).

## Supabase schema and security notes
- `pantry_data`: `user_id uuid primary key references auth.users on delete
  cascade`, `data jsonb not null`, `updated_at timestamptz not null default
  now()`.
- RLS enabled; policies allow `select/insert/update/delete` only when
  `auth.uid() = user_id`.
- Trigger keeps `updated_at` current on update.
- Account deletion: authenticated RPC/Edge Function that deletes the caller's
  `auth.users` row (data cascades) using a server-only secret; never ship the
  service-role key in the client.
- Google OAuth: Google Cloud Web client with the Supabase callback URL
  (`https://<project-ref>.supabase.co/auth/v1/callback`); add production and
  `http://localhost:8002` origins; the existing Drive GIS client stays for
  Drive mode during the transition.

## Implementation checklist (micro-tasks)

### Phase 0 — Safety & setup
- [x] Create branch `feat/supabase-phase1`; leave `main` + dirty skill files untouched.
- [x] Write this spec to `docs/SPEC.md`.
- [ ] Create Supabase project (EU region); record URL + anon key in `config.js` (never secrets).
- [x] Migration `supabase/migrations/0001_pantry_data.sql`: table, RLS policies, `updated_at` trigger, account-deletion RPC (deletes auth user + data for `auth.uid()`).
- [ ] Google Cloud OAuth client (Web) with Supabase callback; add prod + `localhost:8002` origins; enable Google in Supabase Auth; configure redirect allowlist.
- [x] Vendor pinned supabase-js (keep version + MIT license) under `vendor/supabase-js/`; add empty `supabaseUrl`/`supabaseAnonKey` config flag (empty = feature off).

### Phase 1 — Legal & security
- [ ] Update `connect-src` CSP in `index.html` for the Supabase origin.
- [ ] Update `legal/privacy-{en,nl,de}.html`: Supabase processor, Google auth, data, EU/transfers, storage keys, retention, deletion, bump Effective Date.
- [ ] Update `docs/ARCHITECTURE.md`, `docs/THREAT-MODEL.md`, `README.md`.
- [x] Add ADR for the vendored Supabase SDK dependency (`docs/adr/0001-vendored-supabase-sdk.md`).
- [ ] Update privacy tests.

### Phase 2 — Auth I/O
- [ ] Failing tests: missing config, session restore, sign-in success/denied, sign-out, delete account (fake transport).
- [ ] `js/supabase.js`: client init, Google PKCE sign-in, session listener, sign-out, delete account, load/save.
- [ ] Map errors to stable codes (`config_missing`, `auth_denied`, `auth_expired`).

### Phase 3 — Store
- [ ] Failing tests: supabase init/save/retry/offline, guest merge, owner mismatch.
- [ ] `js/store.js`: `mode: "supabase"`, per-user cache key, save/retry/flush/destroy.
- [ ] Reuse `mergeData` for guest → Supabase; owner guard uses Supabase user id.

### Phase 4 — UI & i18n
- [ ] Add strings in `nl`, `en`, `de` (same keys/placeholders).
- [ ] Profile/auth UI: Google sign-in, continue as guest, signed-in state, sign-out, delete-account confirm, error states.
- [ ] Splash/session restore and offline banner reuse.

### Phase 5 — Drive import
- [ ] Failing tests: Drive → Supabase merge/dedupe/summary; failure leaves Drive intact.
- [ ] "Move to Supabase" button in Drive mode → Supabase sign-in → merge/upsert → summary.

### Phase 6 — Verify & rollout
- [ ] `npm test` green.
- [ ] Privacy sync check + accuracy check; CSP/secret scan; `privacy.html` public.
- [ ] Manual QA matrix (guest, sign-in, cross-device, offline, Drive import, sign-out, delete, all languages).
- [ ] Enable feature flag on preview; verify; then release.
- [ ] Separate follow-up: remove Drive mode, scopes, and GSI script.

### Phase 7 — Later (not this release)
- [ ] Apple Sign-In, email + password + SMTP, account linking.
- [ ] Phase 2: AI relay + quota to Supabase Edge Function; retire Worker.

## Decision log
- 2026-12-22: Supabase replaces Google Drive sync; Phase 1 auth + DB only, Google sign-in only; Drive retired after verified migration; Drive import via button inside Drive mode; one Pantry-operated EU project; single JSONB row per user; vendored pinned Supabase SDK.
