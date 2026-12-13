---
name: privacy-compliance
description: Use when a change touches storage, authentication, Google Drive, AI or the Cloudflare Worker, analytics, hosting, controller details, monetization, or the legal policy files. Runs the AGENTS.md privacy verification: locale sync, effective date, data-flow accuracy, public privacy page, and i18n privacy tests.
---

# Privacy Compliance

`AGENTS.md` is the source of truth. The suite entry point is
`project-management/GUARDRAILS.md`. This skill turns the AGENTS checks into a
routine.

## Trigger checklist

Load this skill if the change modifies any of:

- `localStorage`, `sessionStorage`, cookies, IndexedDB, or other persistent
  client storage (`pantry.guest.v1`, `pantry.guest.owner.v1`,
  `pantry.cache.v1.*`, `pantry.session.v1`, `pantry_session_open`).
- OAuth scopes, token storage/lifetime, Drive folder/file names, or data read
  from/written to Drive.
- AI provider, model, prompt contents, logging, `PANTRY_KV`, or the `QUOTA`
  Durable Object.
- Analytics, telemetry, crash reporting, external fonts/CDNs, payment or
  subscription SDKs, or any new `connect-src`/`script-src`/`font-src` origin.
- Controller name, contact email, location, or monetization status.
- Anything under `legal/` or `privacy.html`.

## Mandatory verification

1. **Locale sync** — all three files, identical section IDs in order, same
   effective date:

   ```sh
   for f in legal/privacy-en.html legal/privacy-nl.html legal/privacy-de.html; do
     echo "$f"; grep -o 'section id="[^"]*"' "$f"
   done
   grep -n "Effective Date\|Ingangsdatum\|Inkrafttreten" legal/privacy-*.html
   ```

2. **Technical accuracy** — every key, scope, folder/file name, processor, and
   retention statement matches the code: `js/store.js`, `js/auth.js`,
   `js/drive.js`, `config.js`, `worker/src/*`, `worker/wrangler.toml`.

3. **Privacy page accessibility** — `privacy.html` stays public, has no auth
   gate or redirect, and renders without the app being signed in:

   ```sh
   grep -n "privacy-page.js" privacy.html
   grep -n "auth\|signIn\|login" js/privacy-page.js || true
   ```

4. **Tests** — `npm test` passes, including `tests/i18n-privacy.test.mjs`.

## If material

Bump the Effective Date in all three locale files and note the change. Material
means a new data flow, processor, retention, controller change, or monetization.

## Do not

- Put full legal text in `js/i18n.js` or `js/i18n/**`. Keep it to short UI
  strings; the manual `privacy` section must stay under 600 characters.
- Move `privacy.html` behind auth, a feature flag, or a paywall.
- Add an external origin without updating both the CSP and the policy.
- Change one locale file without the other two.

## Report

State which triggers fired, which policy sections changed, the effective date,
and the test result. If no policy change was needed, say why the data flow is
unchanged.
