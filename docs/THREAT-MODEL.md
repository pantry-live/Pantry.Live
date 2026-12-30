# Pantry Live — Threat Model

Scope: the static client, the optional Supabase backend, the optional
Cloudflare Worker, browser storage, and Google integrations. Review this file
whenever a change touches rendering, storage, authentication, AI, CSP, or
hosting.

## Assets
- User recipes, settings, and pantry input (personal data).
- Supabase account data (`pantry_data` row) and account identifiers/email.
- Supabase access and refresh tokens (persisted in `localStorage` by the SDK).
- Google ID token (AI only, memory-only).
- Google account profile fields (name, locale, subject) and email.
- The Gemini API key (Worker secret).
- Integrity of the published app and its privacy policy.

## Actors and trust boundaries
| Actor | Trust | Boundary |
| --- | --- | --- |
| User / browser | Untrusted input | Client code, `localStorage`, `sessionStorage` |
| Pantry static host | Trusted delivery | Serves HTML/JS/CSS; `_headers` on Cloudflare Pages |
| Supabase (Auth + Postgres, EU) | Trusted processor | Google sign-in, `pantry_data` with RLS, account deletion RPC |
| Cloudflare Worker | Trusted, minimal | Validates token, enforces quota, holds API key |
| Google Identity / OAuth | Trusted identity provider | Token issuance and introspection |
| Google Gemini | External processor | Receives wizard prompt only |
| Malicious document / ZIP | Untrusted | Import path |

## Threats and mitigations
| Threat | Mitigation today | Residual / next step |
| --- | --- | --- |
| Stored/reflected XSS via recipe or AI text | `escapeHtml` at every documented `innerHTML` sink; `icon()` sanitizes names | Enforce structurally (auto-escaping renderer or DOM builders); add DOM/XSS tests per view |
| Token theft through XSS | Escape HTML at sinks; strict CSP (`script-src 'self'` + Google GSI); AI token memory-only; Supabase session in `localStorage` | Any XSS regression exposes the Supabase refresh token; consider Trusted Types, shorter refresh lifetime, or another storage strategy |
| Cross-user data access / RLS bypass | `pantry_data` RLS enforces `auth.uid() = user_id` on select/insert/update/delete; client filters by session user id; table privileges limited to authenticated; RPC/helper execute revoked from `public`/`anon` | Re-audit policies and grants on every migration; never expose service-role key |
| Account mix-up on local data | `pantry.guest.owner.v1` stores Supabase user id (or legacy Google sub from earlier builds); guest merge only on same/no owner; guest copy cleared after successful save; account data not mirrored into guest | Keep owner checks and merge tests when adding providers |
| Persistent session on shared device | Supabase refresh token in `localStorage`; disclosed in policy; sign-out clears local session and per-account cache; guest/account data can be cleared in Profile | Consider session-only mode or storage encryption in a later phase |
| Oversized or malformed backend data | Client preflight and DB check constraint cap `pantry_data` at 2 MiB and require a JSON object; write/read errors mapped to stable codes | Keep constraint and client limit in sync; test boundary |
| OAuth scope abuse | Two Google Cloud Web OAuth clients (Supabase Auth and GIS); both paths use only `openid`/`email`/`profile`; Drive scope removed; built-in AI requests a Google ID token only | Adding broader scopes or providers is a material change requiring policy update |
| Uninvited account creation | Supabase Before User Created hook is enabled and verified; it checks the normalized email against `private.signup_allowlist`; table has RLS, no API grants, and is in the `private` schema; only `supabase_auth_admin` can execute the hook | Hook must stay enabled in the dashboard and the allowlist must be maintained; empty list blocks all new accounts |
| Worker abuse / cost | Per-IP rate limit, tester allowlist, daily quota, attempt window, prompt cap, timeouts | Tester list is manual KV; document rotation |
| Forged/replayed ID token | `tokeninfo` validation, `aud` check, `email_verified` | `tokeninfo` is called per request; consider local JWKS verification + cache |
| Prompt injection / data exfiltration via AI | Only wizard inputs are sent; schema-validated output | Never send saved recipes or Pantry account data; keep prompt server-side length cap |
| Data leakage in errors | Generic client errors; upstream details not forwarded | Keep it that way; do not add verbose error payloads |
| Clickjacking | Not prevented on GitHub Pages; `frame-ancestors` + `X-Frame-Options` via `_headers` on Cloudflare Pages | Confirm Cloudflare Pages is the production host |
| Transport downgrade | HTTPS-only host; HSTS via `_headers` | Add `preload` only after deciding to submit |
| ZIP decompression bomb / memory DoS | Caps: 5 MiB archive, 500 entries, 512 KiB/entry, 1.5 MiB total, 300 recipes/import; encrypted and malformed archives rejected; deflate output checked while streaming | Caps are the guard; keep them bounded and tested |
| User data loss on size rejection | Imports are added atomically and rejected before state changes when the resulting document would exceed 2 MiB | Keep preflight and database constraint aligned |
| Malicious imported text | Text parsing only; no HTML execution | Keep import output escaped and size-limited |
| Third-party supply chain | Self-hosted fonts and vendored Supabase SDK (pinned version, SHA-256 in `vendor/supabase-js/README.md`, ADR); Google GSI is the only external script; CSP allowlist for Supabase project origin and Google APIs | Review upgrades deliberately; no new external origins without CSP + policy review |
| Secrets in repo | Gemini key only in Worker env; Supabase publishable key and Google Client ID are public by design; no service-role key in client | Scan for `AIza`, `service_role`, `sb_secret_`, private keys, `.env*` before release |
| Local data exposure on shared device | Guest/cache data and Supabase session in plaintext browser storage | Disclosed in policy; sign-out clears session/cache; delete data/account clears local copies; consider session-only mode later |
| Account deletion failure | RPC deletes `auth.users`; FK cascade removes `pantry_data`; local session, cache, and guest data cleared only after RPC success | Surface errors without clearing local data prematurely; test RPC + sign-out |
| PWA stale assets | Manifest only (no service worker) | If a service worker is added, require cache versioning and update tests |

## Review triggers and verification
Re-read this file (and often update the policy) when a change touches the trigger
list in `AGENTS.md` §2. Verification commands live in `AGENTS.md` §3;
`security-review` covers rendering, CSP, Worker, and secret checks.
