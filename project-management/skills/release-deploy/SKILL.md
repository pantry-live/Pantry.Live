---
name: release-deploy
description: Use when preparing a release or deployment to Cloudflare Pages, GitHub, or the Cloudflare Worker. Lists config sync, OAuth origins, CSP and ALLOWED_ORIGINS, tester list, and effective-date checks. Proposes commit, push, and deploy but never performs them without approval.
---

# Release and Deploy

This skill prepares a release. It **does not** commit, push, open a PR, deploy,
or change external accounts. Propose each step and wait for explicit approval.

## Preflight

- [ ] `npm test` passes.
- [ ] `definition-of-done` passes.
- [ ] `privacy-compliance` checks pass if data flows or legal files changed.
- [ ] `security-review` passes if rendering, CSP, auth, or Worker changed.
- [ ] No secrets staged: run the secret scan in `security-review`.
- [ ] Working tree reviewed (`git status`, `git diff`) before proposing a
      commit. Do not stage unrelated files.

## Static site (Cloudflare Pages)

- [ ] Repository connected; production branch configured.
- [ ] `_headers` present at the repository root (adds `frame-ancestors`, HSTS,
      `X-Frame-Options`, `Permissions-Policy`).
- [ ] Custom domain points at Cloudflare Pages; HTTPS active.
- [ ] OAuth authorized JavaScript origins include the production origin (and
      `http://localhost:8002` for local).
- [ ] `config.js` has the correct `googleClientId` and `workerUrl`.
- [ ] `manifest.webmanifest` loads (check the browser application panel).

## Cloudflare Worker

- [ ] `GEMINI_API_KEY` set with `wrangler secret put` (never committed).
- [ ] `GOOGLE_CLIENT_ID` matches `config.js`.
- [ ] `ALLOWED_ORIGINS` in `worker/src/index.js` includes the production origin.
- [ ] `DAILY_LIMIT`, attempt window, and reservation TTL are intended values.
- [ ] Tester allowlist (`PANTRY_KV` key `testers`) is current.
- [ ] Worker deployed with the updated `wrangler.toml`.

## Config sync

- [ ] `workerUrl` in `config.js` equals the Worker URL.
- [ ] `connect-src` in `index.html` includes that Worker origin.
- [ ] OAuth scopes unchanged (`openid profile drive.file`) or policy updated.
- [ ] Drive folder/file names unchanged (`Pantry App`, `pantry-data.json`) or
      policy updated.

## Legal

- [ ] If material, effective date bumped in all three `legal/privacy-*.html`.
- [ ] Section counts and IDs match across locales.
- [ ] `privacy.html` still public and unauthenticated.

## Approval gate

Present the prepared diff summary, the test result, and the exact commands you
propose. Wait for approval before running `git commit`, `git push`,
`gh pr create`, `wrangler deploy`, or any account/DNS change.

## Rollback

- Static site: revert the deployment in the Cloudflare Pages dashboard.
- Worker: redeploy the previous version.
- Data: the Drive file is user-owned; do not delete it without user consent.
