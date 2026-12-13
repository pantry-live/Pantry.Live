# AGENTS.md — PantryCooking Privacy & Legal Guardrails

This file is binding guidance for any agent making code or infrastructure changes
in this repository. PantryCooking publishes a public privacy policy and ships to
the Apple App Store, Google Play, and Google OAuth. Breaking the privacy
architecture can cause store rejection, OAuth verification failure, or legal
exposure. Follow these rules for every change.

---

## 1. Privacy Policy Architecture (Do Not Break)

### 1.1 i18n strings stay UI-only

- **Never** add full legal or privacy policy text, paragraphs, or disclosures to
  `js/i18n.js` or any module under `js/i18n/**` (including
  `js/i18n/strings.*.js`).
- `STRINGS` (exported from `js/i18n/strings.*.js` through the `js/i18n.js`
  barrel) and the manual/onboarding content must contain **strictly
  UI labels, short help text, and navigation strings**.
- The only privacy-related strings allowed are short UI affordances such as:
  `privacy.title`, `privacy.openFullPolicy`, `privacy.backToApp`,
  `privacy.loading`, and the brief manual `privacy` section (must stay under 600
  characters and must not duplicate the full policy).
- Full policy text lives **only** in `legal/privacy-en.html`,
  `legal/privacy-nl.html`, and `legal/privacy-de.html` (rendered by
  `privacy.html` via `js/privacy-page.js` / `js/legal-loader.js`).

### 1.2 Locale policy files must stay synchronized

Whenever any policy content changes, update **all three** files together:

- `legal/privacy-en.html`
- `legal/privacy-nl.html`
- `legal/privacy-de.html`

They must have:

- The same wrapper structure: a single `<article class="legal-doc">`.
- **Identical section count and section `id`s in the same order.** Current IDs:
  `data-controller`, `overview`, `local-data`, `google-drive`, `ai-assistant`,
  `legal-basis`, `international-transfers`, `retention-deletion`, `your-rights`,
  `childrens-privacy`, `changes`.
- The same **Effective Date** (currently `December 10, 2026` / localized
  equivalents) in the `legal-doc__meta` line.
- Equivalent **legal substance**: translated content, not truncated or divergent
  clauses. If one language needs a substantive change, all three do.

If a change is **material** (new data flow, new processor, new retention,
controller change, monetization), bump the Effective Date in all three files.

### 1.3 `privacy.html` must remain public

- `privacy.html` must stay **publicly accessible with no authentication, no
  sign-in gate, and no client-side redirect**.
- Do not move it behind a login, feature flag, paywall, or JS auth check.
- Keep it reachable at `https://pantrycooking.app/privacy.html` — required for
  Apple App Store, Google Play, and Google OAuth verification.
- Keep the page functional without the app being signed in (guest/localStorage
  reads only; no API calls required to render the policy).
- Preserve the existing CSP posture in `privacy.html` (and `index.html`) unless a
  change is required and reflected in the policy (see §2.4).

---

## 2. Mandatory Privacy Policy Alignment Triggers

If a task modifies **any** item below, you **must** inspect and, when the data
flow or disclosure changes, update `legal/privacy-en.html`,
`legal/privacy-nl.html`, and `legal/privacy-de.html` (and bump the Effective Date
if material).

### 2.1 Client storage — `js/store.js`, `js/app.js`, `js/auth.js`

Any add / rename / removal / retention change to:

- `localStorage`: `pantry.guest.v1`, `pantry.guest.owner.v1`,
  `pantry.cache.v1.*`
- `sessionStorage`: `pantry.session.v1`, `pantry_session_open`
- `IndexedDB`, cookies, or any other persistent client storage

Update the "Data Stored Locally on Your Device" and "Data Retention and Deletion"
sections so listed keys, storage type (local vs session), purpose, and retention
match the code exactly.

### 2.2 Authentication & Google Drive — `js/auth.js`, `js/drive.js`, `js/ai-auth.js`, `config.js`

Any change to:

- OAuth scopes (currently `openid profile https://www.googleapis.com/auth/drive.file`)
- Folder/file names (`Pantry App`, `pantry-data.json`)
- Token storage or lifetime (access token / ID token in session storage/memory)
- What data is read from or written to Google Drive, or what profile fields are used

Update the "Optional Google Drive Synchronization" section. Any change affecting
Google user data **must comply with the Google API Services User Data Policy,
including Limited Use requirements**, and the policy must keep the Limited Use
statement. Adding a broader scope (e.g. full `drive`) requires explicit policy
changes and should be treated as a material change.

### 2.3 AI & Cloudflare Worker — `js/brainstorm-api.js`, `js/brainstorm-prompt.js`, `worker/src/*`, `worker/wrangler.toml`

Any change to:

- What user data is sent in AI prompts. **Currently wizard inputs only** —
  ingredients, preferences, units, language. Saved recipes and Google Drive files
  must **never** be sent to AI.
- AI model/provider (currently Cloudflare Workers + Google Gemini API;
  `gemini-3.5-flash-lite`). New providers/models must be added as processors in
  the policy.
- Request/prompt logging, or retention of prompts/responses.
- KV (`PANTRY_KV`) or Durable Object (`QUOTA`) data: what is stored, keys,
  identifiers (e.g. account email), and retention/TTL.

Update the "Optional AI Recipe Assistant", "International Data Transfers", and
"Data Retention and Deletion" sections accordingly. Preserve the "no persistent
logs of prompts" statement only if still true.

### 2.4 Analytics, telemetry, crash reporting, third-party SDKs

Adding any of the following is a policy change:

- Analytics or behavioral tracking
- Error/crash reporting (e.g. Sentry)
- External font, CDN, or asset hosts
- Payment processors or subscription SDKs
- Any new external API endpoint or `connect-src`/`script-src`/`font-src` origin

Update the CSP in `index.html` **and** `privacy.html` and update the policy
(overview, processors, international transfers, retention). Keep the
"no advertising trackers or behavioral analytics" claim only if still accurate.

### 2.5 Controller details & monetization status

Changing any of the following requires updating the "Data Controller and Contact
Information" section in all three locale files (material change → bump Effective
Date):

- Developer / controller name (currently **Floris de Kort**)
- Contact email (currently **pantry.live@gmail.com**)
- Address / location (currently **Cologne, Germany**)
- Adding paid features, subscriptions, ads, or in-app purchases (also update
  Google Play / App Store data-safety disclosures and store metadata).

---

## 3. Verification Requirement

Before finishing **any** change that touches data flows or legal files:

1. **Sync check** — confirm all three locale files have identical section counts
   and IDs, and the same Effective Date:
   ```sh
   for f in legal/privacy-en.html legal/privacy-nl.html legal/privacy-de.html; do
     echo "$f"; grep -o 'section id="[^"]*"' "$f"
   done
   ```
2. **Technical accuracy** — verify every key, scope, folder/file name, processor,
   and retention statement in the policy matches the actual code/config
   (`js/store.js`, `js/auth.js`, `js/drive.js`, `config.js`, `worker/src/*`,
   `worker/wrangler.toml`).
3. **Privacy page accessibility** — confirm `privacy.html` has no auth gate and
   still loads via `js/privacy-page.js`.
4. **Run the test suite** — run every test file (or `npm test`):
   ```sh
   for f in tests/*.test.mjs; do node "$f" || exit 1; done
   ```
   All tests in `tests/` must pass, including `tests/i18n-privacy.test.mjs`
   (which enforces that i18n privacy content in `js/i18n.js` / `js/i18n/**`
   stays brief and does not duplicate the full policy).

Only consider a task complete when all four checks pass.

---

## Quick Reference

| Item | Current value |
| --- | --- |
| Controller | Floris de Kort, Cologne, Germany |
| Contact | pantry.live@gmail.com |
| Effective date | December 10, 2026 |
| Public policy URL | https://pantrycooking.app/privacy.html |
| OAuth scopes | `openid profile https://www.googleapis.com/auth/drive.file` |
| Drive folder / file | `Pantry App` / `pantry-data.json` |
| localStorage | `pantry.guest.v1`, `pantry.guest.owner.v1`, `pantry.cache.v1.*` |
| sessionStorage | `pantry.session.v1`, `pantry_session_open` |
| AI stack | Cloudflare Worker + Google Gemini (`gemini-3.5-flash-lite`) |
| AI prompt data | Wizard inputs only — never saved recipes or Drive files |
