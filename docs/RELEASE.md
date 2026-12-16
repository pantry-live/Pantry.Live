# Pantry Live — Release

Checklist for preparing a release. It never commits, pushes, opens a PR, deploys,
or changes external accounts on its own: propose each step and wait for approval.

## Preflight
- [ ] `npm test` passes and the `pantry-workflow` definition of done is met.
- [ ] `privacy-compliance` passes if data flows or legal files changed.
- [ ] `security-review` passes if rendering, CSP, auth, or Worker changed; secret scan clean.
- [ ] Review `git status` and `git diff`; do not stage unrelated files.

## Static site (Cloudflare Pages)
- [ ] Repository connected; production branch configured.
- [ ] `_headers` at the repository root (`frame-ancestors`, HSTS, `X-Frame-Options`, `Permissions-Policy`).
- [ ] Custom domain points at Cloudflare Pages; HTTPS active.
- [ ] OAuth authorized origins include production and `http://localhost:8002`.
- [ ] `config.js` has the correct `googleClientId` and `workerUrl`.
- [ ] `manifest.webmanifest` loads in the browser application panel.

## Cloudflare Worker
- [ ] `GEMINI_API_KEY` set with `wrangler secret put` (never committed).
- [ ] `GOOGLE_CLIENT_ID` matches `config.js`.
- [ ] `ALLOWED_ORIGINS` in `worker/src/index.js` includes production.
- [ ] `DAILY_LIMIT`, attempt window, and reservation TTL are intended values.
- [ ] Tester allowlist (`PANTRY_KV` key `testers`) is current.
- [ ] Worker deployed with the updated `wrangler.toml`.

## Config sync and legal
- [ ] `workerUrl` in `config.js` equals the Worker URL and `connect-src` in `index.html` includes it.
- [ ] Scopes and Drive folder/file names unchanged, or policy updated.
- [ ] If material, Effective Date bumped in all three `legal/privacy-*.html`.
- [ ] Section counts/IDs match across locales; `privacy.html` stays public.

## Approval gate and rollback
Present the diff summary, test result, and exact proposed commands. Wait for
approval before `git commit`, `git push`, `gh pr create`, `wrangler deploy`, or
any account/DNS change. Rollback: revert the Pages deployment or redeploy the
previous Worker version. The Drive file is user-owned; never delete it without consent.
