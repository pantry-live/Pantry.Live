# AGENTS.md — PantryCooking Privacy & Legal Guardrails

Binding guidance for any agent changing this repository. PantryCooking publishes
a public privacy policy and ships to the Apple App Store, Google Play, and
Google OAuth; breaking the privacy architecture can cause store rejection, OAuth
verification failure, or legal exposure.

Current values (storage keys, scopes, endpoints, model, controller, effective
date) live in the code, `docs/ARCHITECTURE.md`, and `legal/`; do not copy them here.

## 1. Privacy Policy Architecture (Do Not Break)
### 1.1 i18n strings stay UI-only
- Never put full legal or privacy policy text in `js/i18n.js` or `js/i18n/**`.
- `STRINGS` and manual/onboarding content contain only UI labels, short help
  text, and navigation strings.
- Only short privacy UI affordances and the brief manual `privacy` section
  (under 600 characters, never duplicating the policy) are allowed.
- Full policy text lives only in `legal/privacy-en.html`, `legal/privacy-nl.html`,
  and `legal/privacy-de.html`, rendered by `privacy.html` via
  `js/privacy-page.js` / `js/legal-loader.js`.

### 1.2 Locale policy files must stay synchronized
Whenever policy content changes, update all three locale files together. They
must have a single `<article class="legal-doc">` wrapper, identical section count
and section `id`s in the same order, the same Effective Date in the
`legal-doc__meta` line (localized as needed), and equivalent legal substance
(translated, never truncated or divergent). If a change is material (new data
flow, processor, retention, controller change, monetization), bump the Effective
Date in all three files.

### 1.3 `privacy.html` must remain public
- Publicly accessible with no authentication, sign-in gate, or client-side
  redirect; never behind a login, feature flag, paywall, or JS auth check.
- Keep it reachable at `https://pantrycooking.app/privacy.html` and functional
  while signed out (guest/localStorage reads only; no API required).
- Preserve the CSP posture in `privacy.html` and `index.html` unless a required
  change is reflected in the policy.

## 2. Mandatory Privacy Policy Alignment Triggers
If a task modifies any item below, inspect and, when the data flow or disclosure
changes, update all three `legal/privacy-*.html` files (bump Effective Date if
material).

### 2.1 Client storage
Any add, rename, removal, or retention change to `localStorage`, `sessionStorage`,
`IndexedDB`, cookies, or other persistent storage: update "Data Stored Locally on
Your Device" and "Data Retention and Deletion" so keys, storage type, purpose,
and retention match the code exactly.

### 2.2 Authentication and Pantry Account
Any change to OAuth providers/scopes, Supabase redirect URLs, token storage or
lifetime, `pantry_data` fields, or profile fields: update "Optional Pantry
Account and Cloud Sync". Changes affecting Google user data must comply with the
Google API Services User Data Policy, including Limited Use requirements; keep
the Limited Use statement. Broader Google scopes or new providers are material.

### 2.3 AI and Cloudflare Worker
Any change to AI prompt data, provider/model, prompt logging or retention, or
KV/Durable Object data: update "Optional AI Recipe Assistant", "International
Data Transfers", and "Data Retention and Deletion". AI receives wizard inputs
only — never saved recipes or Pantry account data. Keep the "no persistent logs
of prompts" statement only if still true.

### 2.4 Analytics, telemetry, and third parties
Adding analytics, tracking, crash reporting, external fonts/CDNs, payment SDKs,
new API endpoints, or new CSP origins is a policy change. Update the CSP in both
`index.html` and `privacy.html` and the policy (overview, processors,
international transfers, retention). Keep the "no advertising trackers or
behavioral analytics" claim only if still accurate.

### 2.5 Controller details and monetization
Changing controller name, contact email, location, or adding paid features,
subscriptions, ads, or in-app purchases requires updating "Data Controller and
Contact Information" in all three files (material). Paid features also require
updated store data-safety disclosures and metadata.

## 3. Verification Requirement
Before finishing any change that touches data flows or legal files:
1. **Sync** — identical section IDs/order and same Effective Date:
   ```sh
   for f in legal/privacy-en.html legal/privacy-nl.html legal/privacy-de.html; do
     echo "$f"; grep -o 'section id="[^"]*"' "$f"
   done
   ```
2. **Accuracy** — every key, scope, folder/file name, processor, and retention
   statement matches the code and config.
3. **Public page** — `privacy.html` has no auth gate and loads via `js/privacy-page.js`.
4. **Tests** — `npm test` passes, including the privacy tests.
5. **Approval and secrets** — never commit, push, open a PR, deploy, or change accounts without approval; no secrets in source; scan before handover.

Only consider a task complete when all checks pass.
