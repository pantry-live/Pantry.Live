# Pantry Live — Release

Checklist for preparing a release. It never commits, pushes, opens a PR, deploys,
or changes external accounts on its own: propose each step and wait for approval.

## Preflight
- [x] `npm test` passes (164 tests; 2026-12-30).
- [x] `privacy-compliance` passes if data flows or legal files changed (2026-12-30).
- [x] `security-review` passes if rendering, CSP, auth, or Worker changed; secret scan clean (2026-12-30).
- [x] Review `git status` and `git diff`; do not stage unrelated files (2026-12-30).

## Static site (Cloudflare Pages)
- [ ] Repository connected; production branch configured.
- [ ] `_headers` at the repository root (`frame-ancestors`, HSTS, `X-Frame-Options`, `Permissions-Policy`).
- [ ] Custom domain points at Cloudflare Pages; HTTPS active.
- [ ] OAuth authorized origins include production and `http://127.0.0.1:5500`.
- [ ] `config.js` has the correct `googleClientId`, `workerUrl`, `supabaseUrl`, and publishable `supabaseAnonKey`.
- [x] Supabase migrations `0002_pantry_data_security.sql` and `0003_signup_allowlist.sql` are applied to the production project (verified 2026-12-27).
- [ ] `manifest.webmanifest` loads in the browser application panel.

Status 2026-12-30: `pantrycooking.app` still serves the older `main` build from
GitHub Pages (`x-github-request-id`, no security headers; stale manifest), so
the repository `_headers` is not active in production yet. Cut over using the
Cloudflare Pages steps in `README.md`, then verify headers with `curl -I` and
the manifest in DevTools → Application → Manifest. Local sign-in works from
`http://127.0.0.1:5500`; production OAuth origins still need to be confirmed
after the Pages cutover.

## Cloudflare Worker
- [ ] `GEMINI_API_KEY` set with `wrangler secret put` (never committed).
- [x] `GOOGLE_CLIENT_ID` matches `config.js` (verified 2026-12-27).
- [ ] `ALLOWED_ORIGINS` in `worker/src/index.js` includes production.
- [ ] `DAILY_LIMIT`, attempt window, and reservation TTL are intended values.
- [ ] Tester allowlist (`PANTRY_KV` key `testers`) is current.
- [x] Supabase Before User Created hook is enabled and verified working (2026-12-27); keep `private.signup_allowlist` current.
- [ ] Worker deployed with the updated `wrangler.toml`.

## Config sync and legal
- [ ] `workerUrl` and `supabaseUrl` in `config.js` equal the deployed origins and `connect-src` in `index.html` includes them.
- [x] Google OAuth configuration reviewed: Supabase Auth and GIS clients use only `openid`, `email`, and `profile`; Drive scope removed (2026-12-27).
- [ ] OAuth callback URLs, redirect allowlists, and production origins verified.
- [x] No material policy change in this cleanup; Effective Date remains 27 December 2026 in all three locales.
- [x] Section IDs/order match across locales; `privacy.html` stays public (verified 2026-12-27).

## Approval gate and rollback
Present the diff summary, test result, and exact proposed commands. Wait for
approval before `git commit`, `git push`, `gh pr create`, applying a new Supabase
migration to production, `wrangler deploy`, or any account/DNS change. Rollback:
revert the Pages deployment or redeploy the previous Worker version. Database
migrations are not automatically reversible; never delete user data without
consent.
