---
name: pantry-workflow
description: Use when planning, implementing, verifying, or finishing any Pantry Live change. Covers Pantry-specific triggers, tests, and definition of done; load the global workflow skill matching the current phase for general process.
---

# Pantry Workflow

Start here for every task. `AGENTS.md` is binding and wins on any conflict; facts
live in `docs/ARCHITECTURE.md`, `docs/THREAT-MODEL.md`, `docs/RELEASE.md`.

Load the global workflow skill for the current phase: `01-design-and-plan`
(requirements and spec gate), `03-isolated-workspace` (branch/worktree),
`04-clean-tdd-builder` (test-first, minimal changes), `05-surgical-refactor`
(behaviour-preserving cleanup), `06-systematic-debugging` (when any check
fails), `07-precommit-code-reviewer` (pre-commit audit), and
`08-verify-and-ship` (final checks and local commits). Use
`02-repo-onboarding-and-setup` only when auditing or bootstrapping the repo.

`AGENTS.md`, this skill, and Pantry's docs override any conflicting convention in
the global skills (for example their `docs/SPEC.md` / `docs/PLAN.md` expectations).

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
