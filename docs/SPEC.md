# Spec: Pantry Live — Supabase backend (Phase 1)

## One-line purpose
Replace Google Drive sync with a Pantry-operated Supabase backend (Google
sign-in + per-user Postgres storage) without breaking the current working app.

## Status
- Phase 1 scope approved: Supabase Auth (Google only) + Postgres/RLS.
- Google Drive mode, scopes, code, and strings retired in the follow-up cleanup.
  Pantry now has guest/local mode and optional Pantry account sync only. The
  Google Cloud Drive OAuth scope has also been removed.
- Supabase Before User Created hook is enabled and verified: non-allowlisted
  sign-ups are refused; the allowlist remains managed in `private.signup_allowlist`.
- Phase 2 (AI relay + quota to a Supabase Edge Function) is a later release.
- Branch: `feat/supabase-phase1`. `main` stays untouched and working.

## Users
Existing Pantry users (guest/local and former Drive users via manual export/import)
and new users of the static web/PWA app.

## Must-have behaviours
1. Guest/local mode keeps working exactly as today; the app behaves as today
   when Supabase config is absent (feature flag).
2. Sign in with Google through Supabase; the session persists and refreshes
   across visits; sign out clears the session.
3. Recipes and settings are stored per user in Supabase with RLS; local cache
   stays the working copy (debounced save, offline retry, flush on sign-out).
4. Guest recipes merge into the signed-in account on first sign-in (same
   dedupe rules as today); the owner guard prevents mixing accounts.
5. Google Drive mode is removed entirely; former Drive users keep their own
   Drive backup and can use Pantry's text/ZIP import/export for manual transfer.
6. Signed-in users can delete their account and all Supabase data; guest/local
   users can delete local data.
7. Privacy policy (en/nl/de), CSP, architecture/threat docs, and tests are
   updated before release.

## Inputs and outputs
- Input: user actions (recipes, settings, language/units), sign-in via Google.
- Output: `pantry_data` row per user: `user_id uuid PK (auth.users)`,
  `data jsonb` (JSON object, max 2 MiB serialized, same shape as the
  `DATA_VERSION = 1` document), `updated_at timestamptz`. RLS:
  `auth.uid() = user_id`.
- Local copies stay: `pantry.guest.v1`, `pantry.guest.owner.v1`, and a Supabase
  cache key per user. Account data is not mirrored into guest storage. The
  Supabase SDK session storage key is documented in the policy.

## Edge cases and rules
- Merge skips duplicates by `id` and lowercased title, like today.
- Local data merges only when the same account (or no prior owner) signs in.
- Guest data is cleared only after the merged Supabase document saves.
- Offline/network failures keep local data, mark offline, retry on reconnect.
- Size limits: 2 MiB per Pantry account document, 5 MiB ZIP archive, 500 ZIP
  entries, 512 KiB/entry, 1.5 MiB total uncompressed, 300 recipes/import.
- No service-role key in the client or repo; the anon/publishable key is public.
- Full legal text stays in `legal/`; UI strings only in `js/i18n/**`.
- Keep the Cloudflare Worker untouched in Phase 1.

## What "done" looks like
- [ ] Google sign-in works from `http://127.0.0.1:5500` (local verified 2026-12-30) and the production host.
- [ ] Recipes sync across two devices/browsers for the same account.
- [ ] Guest data imports into Supabase without duplicates and clears after save.
- [ ] Offline edits survive and retry; sign-out/sign-in restores data.
- [ ] Delete account removes the Supabase user and their data.
- [x] `npm test` passes, including privacy tests.
- [x] Privacy files in sync (same section IDs/order, same Effective Date).
- [x] Drive mode, Drive scopes/code/strings, remote Drive calls, and the Google Cloud Drive scope are gone.

## Out of scope (Later list)
- Apple Sign-In and email + password (including SMTP/confirmation/reset).
- OAuth account linking across providers.
- Phase 2: AI relay + quota to a Supabase Edge Function; retire the Cloudflare
  Worker.
- Automatic import of old Google Drive files; users transfer manually via export/import.
- Normalized per-recipe tables, sharing, real-time collaboration.

## Assumptions
- One Pantry-operated Supabase project in an EU region.
- A single JSONB document per user mirrors the former single-file model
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
- Manual: guest, Google sign-in, cross-device sync, offline, import/export,
  size-limit errors, sign-out, delete data/account, all three languages.

## Retired Google Drive note
Google Drive sync was removed entirely after Supabase verification. The app no
longer requests Drive scopes or reads/writes Drive files, and no longer ships a
Drive sign-in path. Former Drive users can download their existing
`Drive/Pantry App/pantry-data.json` backup from Google Drive and use Pantry's
text/ZIP export and import for manual transfer. There is no automatic Drive
import.

## Supabase schema and security notes
- `pantry_data`: `user_id uuid primary key references auth.users on delete
  cascade`, `data jsonb not null`, `updated_at timestamptz not null default
  now()`.
- Constraints require `jsonb_typeof(data) = 'object'` and serialized size
  `<= 2097152` bytes (2 MiB).
- RLS enabled; policies allow `select/insert/update/delete` only when
  `auth.uid() = user_id`; table privileges limited to `authenticated`.
- Trigger keeps `updated_at` current on update; function execute privileges are
  revoked from `public`/`anon`/`authenticated` as appropriate.
- Account deletion: authenticated `delete_my_account()` RPC deletes the caller's
  `auth.users` row (data cascades); never ship the service-role key in the client.
- Google OAuth: two Google Cloud Web clients: one for Supabase Auth with the
  callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`) and one for
  Google Identity Services (built-in AI only). Add production and
  `http://127.0.0.1:5500` origins. Both paths use only `openid`, `email`, and
  `profile`; no Drive scope is configured.

## Implementation checklist (micro-tasks)

### Phase 0 — Safety & setup
- [x] Create branch `feat/supabase-phase1`; leave `main` + dirty skill files untouched.
- [x] Write this spec to `docs/SPEC.md`.
- [x] Create Supabase project (EU region); record URL + anon key in `config.js` (never secrets).
- [x] Migration `supabase/migrations/0001_pantry_data.sql`: table, RLS policies, `updated_at` trigger, account-deletion RPC (deletes auth user + data for `auth.uid()`).
- [ ] Google Cloud OAuth clients (Web): Supabase callback/origins and GIS origins for built-in AI; add prod + `http://127.0.0.1:5500` origins; enable Google in Supabase Auth; configure redirect allowlist. (Local sign-in verified 2026-12-30; production origin still to add at deploy.)
- [x] Vendor pinned supabase-js (keep version + MIT license) under `vendor/supabase-js/`; add empty `supabaseUrl`/`supabaseAnonKey` config flag (empty = feature off).

### Phase 1 — Legal & security
- [x] Update `connect-src` CSP in `index.html` for the Supabase origin.
- [x] Update `legal/privacy-{en,nl,de}.html`: Supabase processor, Google auth, data, EU/transfers, storage keys, retention, deletion, bump Effective Date.
- [x] Update `docs/ARCHITECTURE.md`, `docs/THREAT-MODEL.md`, `README.md`.
- [x] Add ADR for the vendored Supabase SDK dependency (`docs/adr/0001-vendored-supabase-sdk.md`).
- [x] Update privacy tests.

### Phase 2 — Auth I/O
- [x] Failing tests: missing config, session restore, sign-in success/denied, sign-out, delete account (fake transport).
- [x] `js/supabase.js`: client init, Google PKCE sign-in, session listener, sign-out, delete account, load/save.
- [x] Map errors to stable codes (`config_missing`, `auth_denied`, `auth_expired`).

### Phase 3 — Store
- [x] Failing tests: supabase init/save/retry/offline, guest merge, owner mismatch.
- [x] `js/store.js`: `mode: "supabase"`, per-user cache key, save/retry/flush/destroy.
- [x] Reuse `mergeData` for guest → Supabase; owner guard uses Supabase user id.

### Phase 4 — UI & i18n
- [x] Add strings in `nl`, `en`, `de` (same keys/placeholders).
- [x] Profile/auth UI: Google sign-in, continue as guest, signed-in state, sign-out, delete-account confirm, error states.
- [x] Splash/session restore and offline banner reuse.

### Phase 5 — Drive import (retired)
- [x] Failing tests: Drive → Supabase merge/dedupe/summary; failure leaves Drive intact.
- [x] "Move to Supabase" button in Drive mode → Supabase sign-in → merge/upsert → summary.
- [x] Removed Drive mode, Drive import, Drive scopes, `js/drive.js`, and Drive strings after the Supabase path was verified.
- [x] Removed the Google Drive OAuth scope from Google Cloud; only `openid`, `email`, and `profile` remain (2026-12-27).

### Phase 6 — Verify & rollout
- [x] `npm test` green (164 tests passing).
- [x] Privacy sync check + accuracy check; CSP/secret scan; `privacy.html` public.
- [x] Migration `0002_pantry_data_security.sql` written locally with size/object constraints and privilege hardening.
- [x] Apply migration `0002_pantry_data_security.sql` to the remote Supabase project.
- [x] Add and apply `0003_signup_allowlist.sql` (private allowlist + Before User Created hook).
- [x] Enable the Supabase Before User Created hook in the dashboard (verified working 2026-12-27; maintain `private.signup_allowlist`).
- [ ] Manual QA matrix (guest, sign-in, allowlist rejection, cross-device, offline, import/export, size limits, sign-out, delete data/account, all languages). Allowlist rejection verified; remaining flows pending.
- [ ] Enable feature flag on preview; verify; then release.

### Phase 7 — Later (not this release)
- [ ] Apple Sign-In, email + password + SMTP, account linking.
- [ ] Phase 2: AI relay + quota to Supabase Edge Function; retire Worker.

## Decision log
- 2026-12-22: Supabase replaces Google Drive sync; Phase 1 auth + DB only, Google sign-in only; Drive retired after verified migration; Drive import via button inside Drive mode; one Pantry-operated EU project; single JSONB row per user; vendored pinned Supabase SDK.
- 2026-12-23: Google Drive mode removed entirely; guest/local + Supabase Pantry account only; manual text/ZIP import/export remains; account document capped at 2 MiB with object/size constraints; import caps 5 MiB ZIP / 500 entries / 512 KiB entry / 1.5 MiB total / 300 recipes; guest copy clears after successful merge; account data not mirrored to guest storage.
- 2026-12-27: New Pantry sign-ups restricted by Supabase Before User Created hook and `private.signup_allowlist`; active sessions bypass splash; guest onboarding settings carry into new accounts; account badge moved to the card top-right; privacy policies updated (effective December 27, 2026).
- 2026-12-27: Supabase Before User Created hook enabled and verified working; Google Drive OAuth scope removed from Google Cloud, leaving only `openid`, `email`, and `profile`; Supabase Auth and Google Identity Services remain separate Web OAuth clients.
