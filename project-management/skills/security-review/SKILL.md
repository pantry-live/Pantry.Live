---
name: security-review
description: Use when reviewing or changing rendering, CSP, OAuth scopes, token storage, the Cloudflare Worker, import or ZIP handling, or any external endpoint. Checks XSS and escaping, header and CSP posture, least privilege, secret handling, and abuse limits.
---

# Security Review

A focused pass before finishing any change that touches trust boundaries.

## Checklist

### Rendering and XSS

- Every dynamic value inserted into HTML goes through `escapeHtml`
  (`js/ui.js`). Check new `innerHTML`, `insertAdjacentHTML`, and template
  strings.
- `icon()` only accepts sanitized names.
- Prefer `textContent` or DOM nodes over raw HTML strings, especially for user
  or AI content.
- Do not pass untrusted strings to `openModal({ body })` as HTML.

```sh
grep -rn "innerHTML\|insertAdjacentHTML\|outerHTML\|document.write" js/
```

### CSP and headers

- Preserve `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`,
  `form-action 'self'`.
- `privacy.html` keeps its stricter policy (self only).
- New origins require a deliberate CSP change in `index.html` and a policy
  review. `_headers` adds `frame-ancestors`, HSTS, and `X-Frame-Options` on
  Cloudflare Pages; GitHub Pages ignores it.

### Authentication and tokens

- Scopes stay minimal: `openid profile drive.file`.
- Drive access token: `sessionStorage`, short-lived. AI ID token: memory only.
- No secrets in the client. `GEMINI_API_KEY` is Worker-env only.
- Sign-out revokes/clears the token.

### Worker

- Per-IP rate limit runs before Google/Gemini calls.
- ID token is validated (`aud`, `email_verified`) and checked against the tester
  allowlist.
- Prompt length is capped; only wizard inputs are sent.
- Daily quota and attempt window are enforced by the Durable Object.
- Errors are generic; upstream details and `candidates` are not leaked.
- CORS only allows listed origins.

### Input handling

- Recipe text is never executed as HTML.
- Import/ZIP parsing has (or should gain) entry-count and size limits.
- Search and regex inputs are escaped.

### Secrets

```sh
grep -rn "AIza\|-----BEGIN\|API_KEY\|secret\|\.env" \
  --include="*.js" --include="*.toml" --include="*.json" .
```

Expected: the public OAuth client ID, env references (`env.GEMINI_API_KEY`), and
the legacy cleanup line in `js/app.js`. Anything else is a finding.

## Severity

| Severity | Meaning |
| --- | --- |
| High | Exploitable XSS, token leakage, scope escalation, secret exposure |
| Medium | DoS, missing header protection, over-broad data returned, auth edge case |
| Low | Hardening, dead code, misleading fallback, doc drift |

## Report

List findings with severity and `file:line`, the mitigation applied, and any
residual risk. If a fix is out of scope, record it in
`docs/THREAT-MODEL.md` rather than silently leaving it.
