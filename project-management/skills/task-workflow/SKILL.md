---
name: task-workflow
description: Use at the start of any Pantry Live task to plan, scope, and track work. Enforces small increments, todowrite tracking, commit-message conventions as guidance only, and explicit user approval before commit, push, PR, or deploy.
---

# Task Workflow

Use this skill to plan and run a task without surprising the user or sprawling
the change.

## Rules

- Inspect before changing: read the relevant files and tests first.
- Use a todo list for any task with 3+ steps. Mark exactly one item in progress.
- Keep changes small and focused. Do not refactor unrelated code.
- Never commit, push, open a PR, deploy, or change external accounts without
  explicit approval. Propose the step and wait.
- If a change triggers `privacy-compliance` or `security-review`, stop and load
  that skill before writing code.

## Workflow

1. **Clarify** — restate the goal and the acceptance criteria. Ask only what
   blocks progress.
2. **Inspect** — read `AGENTS.md`, the relevant modules, and the tests.
3. **Plan** — write a short todo list (3–7 items). Note files to touch.
4. **Implement** — smallest change that satisfies the goal. Follow existing
   conventions; do not add libraries or abstractions.
5. **Verify** — run `testing-strategy`; run `privacy-compliance` and
   `security-review` if triggered.
6. **Report** — list files changed, tests run, and anything left open. Offer the
   commit/PR/deploy step for approval; do not perform it.

## Commit and PR conventions (guidance only)

The repository uses short prefixes such as `feat:`, `fix:`, `improve:`, `add:`,
and `docs:`. When the user asks for a commit, write a concise message in that
style. Never run `git commit`, `git push`, `gh pr create`, or a deploy command
without approval.

## Anti-patterns

- Large mixed changes (refactor + feature + formatting).
- New dependencies without an ADR and approval.
- Editing legal, CSP, OAuth, or storage code as a side effect.
- Declaring done before `definition-of-done` passes.
