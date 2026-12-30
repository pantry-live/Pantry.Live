---
name: security-review
description: Use when reviewing or changing rendering, CSP, OAuth, token storage, the Cloudflare Worker, import or ZIP handling, or any external endpoint. Checks Pantry-specific XSS, CSP, token, Worker, and import rules, and includes a short general security baseline.
---

# Security Review

Pantry-specific pass before finishing a change that touches trust boundaries. The
general baseline below is intentionally short; `07-precommit-code-reviewer`
(Audit 1) and `04-clean-tdd-builder` carry the broader pre-commit and input rules.

## General baseline
- No secrets in source, logs, errors, test fixtures, or commits; public configuration lives in `config.js`, private values in environment variables.
- Validate and normalise untrusted input once at the boundary.
- Apply least privilege to tokens, scopes, files, and network access.
- Return generic errors to users; keep upstream details and `candidates` out of responses.
- Never disable authentication or add debug backdoors.

## Rendering and XSS
- Every dynamic value inserted as HTML goes through `escapeHtml` (`js/ui.js`);
  check new `innerHTML`, `insertAdjacentHTML`, and template strings.
- `icon()` accepts only sanitized names. Never pass untrusted strings to
  `openModal({ body })` as HTML.
```sh
grep -rn "innerHTML\|insertAdjacentHTML\|outerHTML\|document.write" js/
```

## CSP and headers
- Preserve `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`,
  `form-action 'self'`; `privacy.html` keeps its stricter self-only policy.
- New origins require a CSP change in `index.html` and a policy review. `_headers`
  adds `frame-ancestors`, HSTS, and `X-Frame-Options` on Cloudflare Pages.

## Auth, tokens, and Worker
- OAuth clients/scopes, token storage, and lifetimes match `docs/ARCHITECTURE.md`; the Gemini
  API key is Worker-env only; there is no Drive scope or Drive token; Supabase
  sign-out clears the local session/cache; the AI ID token stays memory-only.
- Worker checks: per-IP rate limit before Google/Gemini calls; ID token validation
  (`aud`, `email_verified`) and tester allowlist; prompt length cap and
  wizard-inputs-only; daily quota/attempt window in the Durable Object; errors
  omit `candidates` and upstream details; CORS limited to listed origins.

## Input and secrets
- Recipe text is never executed as HTML; import/ZIP parsing keeps entry-count and
  size limits; escape search and regex inputs.
```sh
grep -rn "AIza\|-----BEGIN\|API_KEY\|secret\|\.env" \
  --include="*.js" --include="*.toml" --include="*.json" .
```
Expected: the public OAuth client ID, env references, and the legacy cleanup line
in `js/app.js`. Anything else is a finding.

## Severity and report
| Severity | Meaning |
| --- | --- |
| High | Exploitable XSS, token leakage, scope escalation, secret exposure |
| Medium | DoS, missing header protection, over-broad data, auth edge case |
| Low | Hardening, dead code, misleading fallback, doc drift |

List findings with severity and `file:line`, mitigation, and residual risk. If a
fix is out of scope, record it in the private notes, not silently.
