# Pantry Live — Project Management Skills

A small suite of skills that keeps development on this repository functional,
simple, and privacy-safe. The skills are plain `SKILL.md` files so they work in
opencode (via `opencode.json` → `skills.paths`) and can be reused by any agent
that reads the same format.

## Scope

This suite is **Pantry-specific**, not a general-purpose skill library. It
references Pantry files, storage keys, the Cloudflare Worker, and the three
policy locales. Do not reuse it unchanged in another project.

## Guardrails

[`AGENTS.md`](../AGENTS.md) is the canonical, binding source for privacy and
legal rules. [`GUARDRAILS.md`](./GUARDRAILS.md) is this suite's entry point: it
maps `AGENTS.md` sections to skills and lists the non-negotiables. The text is
not copied here, so the guardrails cannot drift.

## How to use

- Skills are loaded from `project-management/skills/` (registered in
  `opencode.json`).
- Start any task with `task-workflow`, then load the skill that matches the
  area you are touching.
- Finish with `definition-of-done`.
- `AGENTS.md` is binding. Where a skill and `AGENTS.md` disagree, `AGENTS.md`
  wins.

## Approval policy

These skills **never** commit, push, open a PR, deploy, or change external
accounts on their own. They propose the step and wait for explicit human
approval. Treat every irreversible action as a decision for the user.

## Skill index

| Skill | Load it when you are… |
| --- | --- |
| `task-workflow` | planning or starting any task |
| `karpathy-coding-guidelines` | writing, reviewing, or refactoring code with small, verifiable changes |
| `sdlc-guardrails` | implementing or reviewing a change |
| `privacy-compliance` | touching storage, auth, Drive, AI, analytics, hosting, controller details, monetization, or legal files |
| `security-review` | touching rendering, CSP, OAuth, tokens, the Worker, imports/ZIP, or external endpoints |
| `testing-strategy` | adding behavior or verifying a change |
| `frontend-architecture` | adding or refactoring UI code |
| `data-model-migration` | changing data shape, storage keys, or migrations |
| `i18n` | adding or editing user-facing text or languages |
| `accessibility-ux` | building dialogs, navigation, forms, or cooking mode |
| `release-deploy` | preparing a release or deployment |
| `definition-of-done` | before declaring a task complete |

## Supporting docs

- [`AGENTS.md`](../AGENTS.md) — binding privacy and legal guardrails (canonical).
- [`GUARDRAILS.md`](./GUARDRAILS.md) — suite entry point and section-to-skill map.
- `docs/ARCHITECTURE.md` — module map, data flows, storage inventory.
- `docs/THREAT-MODEL.md` — assets, threats, mitigations, residual risks.
- `project-management/CODEBASE-STATE-REPORT.md` — current state and open items.

## Adding a skill

1. Create `project-management/skills/<name>/SKILL.md`.
2. Add frontmatter with a lowercase hyphenated `name` matching the folder and a
   `description` that front-loads trigger words.
3. Keep the body short: purpose, when to use, checklist, commands, approval
   gates, references.
4. Update the index table above.
