---
name: sdlc-guardrails
description: Use when planning, implementing, or reviewing any Pantry Live change to keep work small, testable, and approval-gated. Enforces small increments, module size budgets, the zero-runtime-dependency policy, and links to privacy, security, testing, and release skills.
---

# SDLC Guardrails

The operating rules for changing this repository.

## Non-negotiables

- `AGENTS.md` is binding. Read it before any change that touches data flows or
  legal files. The suite entry point is `project-management/GUARDRAILS.md`.
- No commit, push, PR, or deploy without explicit user approval.
- No new runtime dependency without an ADR and approval. The client is a
  zero-dependency static app by design.
- No new external origin (script, font, API, CDN) without a CSP change and a
  privacy policy review.

## Change sizing

- One concern per change. If a diff mixes a refactor with a feature, split it.
- Prefer the smallest change that satisfies the requirement.
- Do not introduce abstractions for one use. Follow existing patterns.
- Module budget: aim for ≤ ~400 lines per focused JS module, one responsibility
  per file. Coordinators stay thin; largest modules today are
  `js/views/cooking-list.js`, `js/views/brainstorm-wizard.js`, and
  `js/i18n/strings.*.js`. Do not grow them; split further only with approval
  (see `frontend-architecture`).

## Dependency policy

- Runtime dependencies: none, unless an ADR explains the need, the size, the
  security posture, and the maintenance cost.
- Dev tooling: keep it light. `npm test` uses Node's built-in runner; CI has no
  install step.
- Pin or justify anything that fetches from the network at build time.

## Escalation gates

Stop and load the relevant skill, then ask the user, when a change touches:

| Area | Skill |
| --- | --- |
| Storage keys, OAuth, Drive, AI, analytics, hosting, policy, controller, monetization | `privacy-compliance` |
| Rendering, CSP, tokens, Worker, imports/ZIP, external endpoints | `security-review` |
| Test strategy or verification | `testing-strategy` |
| UI structure or oversized modules | `frontend-architecture` |
| Data shape or migrations | `data-model-migration` |
| User-facing strings or languages | `i18n` |
| Dialogs, navigation, forms, cooking mode | `accessibility-ux` |
| Release or deploy | `release-deploy` |

## Workflow loop

1. Plan with `task-workflow`.
2. Implement in small increments.
3. Verify with `testing-strategy`.
4. Check `privacy-compliance` and `security-review` if triggered.
5. Pass `definition-of-done`.
6. Report and wait for approval on irreversible steps.

## Anti-patterns

- Adding a framework, bundler, or state library.
- Duplicating config (endpoints, scopes, storage keys) in multiple files.
- Editing the CSP and the policy in separate, unlinked changes.
- Growing a view file instead of splitting it.
- Silent behavior changes to save, merge, or auth.
