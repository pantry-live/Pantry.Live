# Pantry Live — Threat Model

Scope: the static client, the optional Cloudflare Worker, browser storage, and
Google integrations. The goal is to keep changes from quietly weakening
privacy or security. Review this file whenever a change touches rendering,
storage, authentication, AI, CSP, or hosting.

## Assets

- User recipes, settings, and pantry input (personal data).
- Google Drive access token and Google ID token.
- Google account profile fields (name, locale, subject) and email (Worker only).
- The Gemini API key (Worker secret).
- Integrity of the published app and its privacy policy.

## Actors and trust boundaries

| Actor | Trust | Boundary |
| --- | --- | --- |
| User / browser | Untrusted input | Client code, `localStorage`, `sessionStorage` |
| Pantry static host | Trusted delivery | Serves HTML/JS/CSS; `_headers` on Cloudflare Pages |
| Cloudflare Worker | Trusted, minimal | Validates token, enforces quota, holds API key |
| Google Identity / OAuth | Trusted identity provider | Token issuance and introspection |
| Google Drive | Trusted storage | App-owned file via `drive.file` |
| Google Gemini | External processor | Receives wizard prompt only |
| Malicious document / ZIP | Untrusted | Import path |

## Threats and mitigations

| Threat | Mitigation today | Residual / next step |
| --- | --- | --- |
| Stored/reflected XSS via recipe or AI text | `escapeHtml` at every documented `innerHTML` sink; `icon()` sanitizes names | Enforce structurally (auto-escaping renderer or DOM builders); add DOM/XSS tests per view |
| Token theft through XSS | Drive token in `sessionStorage`; AI token memory-only; strict CSP | Any XSS regression exposes the Drive token; consider Trusted Types and a safer token strategy |
| OAuth scope abuse | `openid profile` + `drive.file` only | Adding broader scopes is a material change requiring policy update |
| Worker abuse / cost | Per-IP rate limit, tester allowlist, daily quota, attempt window, prompt cap, timeouts | Tester list is manual KV; document rotation |
| Forged/replayed ID token | `tokeninfo` validation, `aud` check, `email_verified` | `tokeninfo` is called per request; consider local JWKS verification + cache |
| Prompt injection / data exfiltration via AI | Only wizard inputs are sent; schema-validated output | Never send saved recipes or Drive files; keep prompt server-side length cap |
| Data leakage in errors | Generic client errors; upstream details not forwarded | Keep it that way; do not add verbose error payloads |
| Clickjacking | Not prevented on GitHub Pages; `frame-ancestors` + `X-Frame-Options` via `_headers` on Cloudflare Pages | Confirm Cloudflare Pages is the production host |
| Transport downgrade | HTTPS-only host; HSTS via `_headers` | Add `preload` only after deciding to submit |
| ZIP decompression bomb / memory DoS | Caps: 25 MB archive, 500 entries, 2 MB/entry, 10 MB total; encrypted and malformed archives rejected; deflate output checked while streaming | Caps are the guard; keep them bounded and tested |
| Malicious imported text | Text parsing only; no HTML execution | Keep import output escaped and size-limited |
| Third-party supply chain | Self-hosted fonts; Google GSI is the only external script; CSP allowlist | No new external origins without CSP + policy review |
| Secrets in repo | Gemini key only in Worker env; client ID is public by design | Scan for `AIza`, private keys, `.env*` before release |
| Local data exposure on shared device | Guest/cache data in plaintext storage | Disclosed in policy; offer clear-data and consider sign-out prompt for mirrored data |
| Account mix-up on merge | Local recipes merge only when the same `sub` (or no owner) signs in | Keep the owner key in sync; test the mismatch path |
| PWA stale assets | Manifest only (no service worker) | If a service worker is added, require cache versioning and update tests |

## Known issues to fix (from the code review)

| Severity | Issue | Location |
| --- | --- | --- |
| Medium | Sign-out leaves Drive data mirrored under `pantry.guest.v1` | `js/store.js` |
| Low | CORS falls back to the first allowed origin for unknown origins | `worker/src/index.js` |
| Low | Worker returns upstream `candidates` to the browser | `worker/src/index.js` |

Resolved: ZIP import limits, no-JS policy links, rejected AI init caching,
sign-in timeout, and the dead `elements.headerBack` reference.

## Review triggers

A change requires this threat model to be re-read (and often the policy
updated) when it touches:

- `localStorage` / `sessionStorage` / IndexedDB / cookies.
- OAuth scopes, token storage, Drive folder/file names.
- AI provider, model, prompt contents, logging, KV/Durable Object data.
- Analytics, telemetry, crash reporting, external fonts/CDNs, CSP origins.
- Controller/contact details, paid features, ads, or in-app purchases.

See `AGENTS.md` §2 for the binding list.

## Verification commands

```sh
# Locale policy files stay in sync
for f in legal/privacy-en.html legal/privacy-nl.html legal/privacy-de.html; do
  echo "$f"; grep -o 'section id="[^"]*"' "$f"
done

# Privacy page has no auth gate and loads via its controller
grep -n "privacy-page.js" privacy.html
grep -n "auth\." js/privacy-page.js || true

# Secret scan (expect only public identifiers and env references)
grep -rn "AIza\|-----BEGIN\|GEMINI_API_KEY" --include="*.js" --include="*.toml" .

# Run the suite
npm test
```
