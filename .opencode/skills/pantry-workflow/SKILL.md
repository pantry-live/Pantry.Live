---
name: pantry-workflow
description: Use when planning, implementing, verifying, or finishing any Pantry Live change. Covers Pantry-specific triggers, tests, and definition of done; load global project-workflow for the general process.
---

# Pantry Workflow

Start here for every task. `AGENTS.md` is binding and wins on any conflict; facts
live in `docs/ARCHITECTURE.md`, `docs/THREAT-MODEL.md`, `docs/RELEASE.md`.

Load global skills for general practice: `project-workflow` (process, approval
gates, self-review, handover), `coding-principles` (minimal surgical changes),
and `security-baseline` (secrets, untrusted input, least privilege).

## Pantry rules
- Static first: no framework, bundler, or runtime dependency; a runtime
  dependency requires an ADR and approval. `npm test` uses Node's built-in runner.
- No new external origin (script, font, API, CDN) without a CSP change and
  policy review.
- Load `privacy-compliance` / `security-review` before coding when triggered.
- Delivery follows `docs/RELEASE.md`; keep coordinators thin.

## Tests
Run `npm test` (CI runs it on push/PR). Add or confirm per change: unit test for
pure logic (new branch + failure); store test for mutation/merge/save (new +
existing data); Worker test for success/auth failure/limit; DOM/escaping test
for UI with user or AI text; migration test + `docs/ARCHITECTURE.md` update for
schema/storage; i18n existence + placeholder tests for all three languages.

Manual checks when touched: guest add/edit/reload/offline; sign-in merge/reload/
sign-out; token expiry retry; AI tester/limit/malformed; `.txt`/`.zip` import;
cooking navigation/voice; manifest install. Automation gaps live in private notes.

## Definition of Done
- [ ] `npm test` passes.
- [ ] `privacy-compliance` passed if `AGENTS.md` §2 triggered.
- [ ] `security-review` passed if rendering/CSP/auth/Worker/import changed.
- [ ] Schema/storage change has a migration and architecture doc update.
- [ ] New strings exist in `nl`, `en`, `de`; no legal text in i18n.
- [ ] UI keyboard/accessibility checked; docs accurate.

## Escalation
Ask before changing scopes, storage keys, AI providers, CSP origins, controller,
monetization, or legal text.
