---
name: security-review
description: Use when reviewing or changing rendering, CSP, OAuth, token storage, the Cloudflare Worker, import or ZIP handling, or any external endpoint. Checks Pantry-specific XSS, CSP, token, Worker, and import rules; load global security-baseline for general security practice.
---

# Security Review

Pantry-specific pass before finishing a change that touches trust boundaries. For
general practice (untrusted input, least privilege, secrets, generic errors), load
global `security-baseline`; this skill lists only project-specific checks.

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
- Scopes, token storage, and lifetimes match `docs/ARCHITECTURE.md`; the Gemini
  API key is Worker-env only; sign-out clears/revokes the Drive token.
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
