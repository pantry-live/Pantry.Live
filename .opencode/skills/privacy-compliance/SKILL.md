---
name: privacy-compliance
description: Use when a change touches storage, authentication, Google OAuth, AI or the Cloudflare Worker, analytics, hosting, controller details, monetization, or legal files. Runs the AGENTS.md privacy verification routine.
---

# Privacy Compliance

`AGENTS.md` is the source of truth; its §2 lists the binding triggers. Current
keys, scopes, endpoints, and model live in `docs/ARCHITECTURE.md` and the code.

## Triggers
Load this skill when modifying persistent client storage (`localStorage`,
`sessionStorage`, cookies, IndexedDB) or the storage/token inventory in
`docs/ARCHITECTURE.md`; OAuth providers/scopes, token storage/lifetime, or
redirect URLs; AI provider/model, prompt data, logging, KV or Durable Object
data; analytics, telemetry, crash reporting, external fonts/CDNs, payment SDKs,
or any new CSP origin; controller details, monetization, `legal/`, or
`privacy.html`.

## Mandatory verification
1. **Locale sync** — identical section IDs in order and same effective date:
   ```sh
   for f in legal/privacy-en.html legal/privacy-nl.html legal/privacy-de.html; do
     echo "$f"; grep -o 'section id="[^"]*"' "$f"
   done
   grep -n "Effective Date\|Ingangsdatum\|Inkrafttreten" legal/privacy-*.html
   ```
2. **Technical accuracy** — every key, scope, endpoint, processor, and
   retention statement matches `js/store.js`, `js/supabase.js`, `js/auth.js`,
   `js/ai-auth.js`, `config.js`, `worker/src/*`, and `worker/wrangler.toml`.
3. **Public page** — `privacy.html` stays public, unauthenticated, redirect-free,
   and renders signed out:
   ```sh
   grep -n "privacy-page.js" privacy.html
   grep -n "auth\|signIn\|login" js/privacy-page.js || true
   ```
4. **Tests** — `npm test` passes, including the i18n privacy test.

## Rules
- Material change (new data flow, processor, retention, controller, monetization):
  bump the Effective Date in all three locale files and note it.
- Full legal text never goes in `js/i18n.js` or `js/i18n/**`; the manual privacy
  section stays under 600 characters.
- Never gate `privacy.html`, add an external origin without CSP + policy, or
  change one locale without the other two.

## Report
State which triggers fired, which policy sections changed, the effective date,
and the test result; if no policy change was needed, say why the data flow is unchanged.
