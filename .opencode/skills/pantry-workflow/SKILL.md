---
name: pantry-workflow
description: Use when planning, implementing, verifying, or finishing any Pantry Live change. Covers scoping, small increments, dependency policy, escalation, required tests, and definition of done.
---

# Pantry Workflow

Start here for every task. `AGENTS.md` is binding and wins on any conflict; facts
live in `docs/ARCHITECTURE.md`, `docs/THREAT-MODEL.md`, `docs/RELEASE.md`.

## Rules
- Inspect first: read `AGENTS.md`, relevant modules, tests, and docs.
- Use a todo list for 3+ steps; keep one item in progress.
- One concern per change; smallest change that works. No unrelated refactors,
  frameworks, bundlers, or single-use abstractions.
- No new runtime dependency without an ADR and approval; dev tooling stays light
  (`npm test` uses Node's built-in runner).
- No new external origin (script, font, API, CDN) without a CSP change and
  policy review.
- Never commit, push, open a PR, deploy, or change external accounts without explicit
  approval. Propose the step and wait.
- Load `privacy-compliance` / `security-review` before coding when triggered.

## Workflow
1. **Clarify** — restate goal and acceptance criteria; ask only what blocks.
2. **Inspect** — read `AGENTS.md`, docs, modules, tests.
3. **Plan** — 3–7 todos; note files to touch; see `docs/RELEASE.md` for delivery.
4. **Implement** — match existing conventions; keep coordinators thin.
5. **Verify** — run the suite and required checks.
6. **Report** — files changed, commands/results, open items. Offer git/deploy
   steps for approval; do not run them.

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
- [ ] Scope matches the request; no unrelated edits; `npm test` passes.
- [ ] `privacy-compliance` passed if `AGENTS.md` §2 triggered.
- [ ] `security-review` passed if rendering/CSP/auth/Worker/import changed.
- [ ] Schema/storage change has a migration and architecture doc update.
- [ ] New strings exist in `nl`, `en`, `de`; no legal text in i18n.
- [ ] UI keyboard/accessibility checked; docs accurate; secret scan clean.
- [ ] No irreversible action executed without approval.

Report files changed, commands/results, findings, deferred items. Stop and ask
before scopes, storage keys, AI providers, CSP origins, controller, monetization,
or legal text; before a large refactor; or before commit, push, deploy, DNS, or account changes.
