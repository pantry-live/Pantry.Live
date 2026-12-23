# Pantry Live — Threat Model

Scope: the static client, the optional Supabase backend, the optional
Cloudflare Worker, browser storage, and Google integrations. Review this file
whenever a change touches rendering, storage, authentication, AI, CSP, or
hosting.

## Assets
- User recipes, settings, and pantry input (personal data).
- Supabase account data (`pantry_data` row) and account identifiers/email.
- Supabase access and refresh tokens (persisted in `localStorage` by the SDK).
- Google Drive access token (Drive mode) and Google ID token (AI only).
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
| Google Drive | Trusted storage | App-owned file via `drive.file` (transitional) |
| Google Gemini | External processor | Receives wizard prompt only |
| Malicious document / ZIP | Untrusted | Import path |

## Threats and mitigations
| Threat | Mitigation today | Residual / next step |
| --- | --- | --- |
| Stored/reflected XSS via recipe or AI text | `escapeHtml` at every documented `innerHTML` sink; `icon()` sanitizes names | Enforce structurally (auto-escaping renderer or DOM builders); add DOM/XSS tests per view |
| Token theft through XSS | Escape HTML at sinks; strict CSP (`script-src 'self'` + Google GSI); Drive token in `sessionStorage`; AI token memory-only; Supabase session in `localStorage` | Any XSS regression exposes the Supabase refresh token and Drive token; consider Trusted Types, shorter refresh lifetime, or another storage strategy |
| Cross-user data access / RLS bypass | `pantry_data` RLS enforces `auth.uid() = user_id` on select/insert/update/delete; client filters by session user id; RPC execute revoked from `public`/`anon` | Re-audit policies on every migration; never expose service-role key |
| Account mix-up on local data | `pantry.guest.owner.v1` stores Supabase user id (or legacy Google sub); guest merge only on same/no owner; Drive import requires matching Google subject | Keep owner checks in tests when adding providers |
| Persistent session on shared device | Supabase refresh token in `localStorage`; disclosed in policy; sign-out removes session; cache/working copy can be cleared in Profile | Consider session-only mode or storage encryption in a later phase |
| Drive import data loss | Import reads existing file only (GET), merges into Supabase, never writes/deletes Drive; Drive remains a backup | Keep `readExistingData` read-only and test no POST/PATCH/DELETE |
| OAuth scope abuse | Supabase Google sign-in uses basic profile/email; Drive mode uses `openid profile` + `drive.file` only | Adding broader scopes is a material change requiring policy update |
| Worker abuse / cost | Per-IP rate limit, tester allowlist, daily quota, attempt window, prompt cap, timeouts | Tester list is manual KV; document rotation |
| Forged/replayed ID token | `tokeninfo` validation, `aud` check, `email_verified` | `tokeninfo` is called per request; consider local JWKS verification + cache |
| Prompt injection / data exfiltration via AI | Only wizard inputs are sent; schema-validated output | Never send saved recipes or Drive files; keep prompt server-side length cap |
| Data leakage in errors | Generic client errors; upstream details not forwarded | Keep it that way; do not add verbose error payloads |
| Clickjacking | Not prevented on GitHub Pages; `frame-ancestors` + `X-Frame-Options` via `_headers` on Cloudflare Pages | Confirm Cloudflare Pages is the production host |
| Transport downgrade | HTTPS-only host; HSTS via `_headers` | Add `preload` only after deciding to submit |
| ZIP decompression bomb / memory DoS | Caps: 25 MB archive, 500 entries, 2 MB/entry, 10 MB total; encrypted and malformed archives rejected; deflate output checked while streaming | Caps are the guard; keep them bounded and tested |
| Malicious imported text | Text parsing only; no HTML execution | Keep import output escaped and size-limited |
| Third-party supply chain | Self-hosted fonts and vendored Supabase SDK (pinned version, SHA-256 in `vendor/supabase-js/README.md`, ADR); Google GSI is the only external script; CSP allowlist for Supabase project origin and Google APIs | Review upgrades deliberately; no new external origins without CSP + policy review |
| Secrets in repo | Gemini key only in Worker env; Supabase publishable key and Google Client ID are public by design; no service-role key in client | Scan for `AIza`, `service_role`, `sb_secret_`, private keys, `.env*` before release |
| Local data exposure on shared device | Guest/cache data and Supabase session in plaintext browser storage | Disclosed in policy; sign-out and delete-account clear session/cache; consider clear-data prompt for mirrored data |
| Account deletion failure | RPC deletes `auth.users`; FK cascade removes `pantry_data`; local cache cleared after success | Surface errors without clearing local data prematurely; test RPC + sign-out |
| PWA stale assets | Manifest only (no service worker) | If a service worker is added, require cache versioning and update tests |

## Review triggers and verification
Re-read this file (and often update the policy) when a change touches the trigger
list in `AGENTS.md` §2. Verification commands live in `AGENTS.md` §3;
`security-review` covers rendering, CSP, Worker, and secret checks.
