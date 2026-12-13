# Pantry Live — Guardrails (Suite Entry Point)

**Canonical source:** the repository-root [`AGENTS.md`](../AGENTS.md). That file
is binding. This page indexes it for the skill suite; it does not replace,
restate, or weaken it.

## Scope

This suite is **Pantry-specific**, not a general-purpose skill library. Every
skill references Pantry files, storage keys, the Cloudflare Worker, or the three
policy locales. Do not reuse these skills unchanged in another project.

## Why there is one copy

`AGENTS.md` stays at the repository root because agents and reviewers auto-load
it there. Copying its text into this folder would create two sources of truth
and let the privacy and legal guardrails drift. The suite links to it instead.

## Mapping

| AGENTS.md | Skill |
| --- | --- |
| §1 Privacy policy architecture | `privacy-compliance` |
| §1.1 i18n stays UI-only | `i18n`, `privacy-compliance` |
| §1.2 Locale sync + effective date | `privacy-compliance` |
| §1.3 `privacy.html` stays public | `privacy-compliance`, `release-deploy` |
| §2.1 Client storage triggers | `privacy-compliance`, `data-model-migration` |
| §2.2 Auth + Google Drive | `privacy-compliance`, `security-review` |
| §2.3 AI + Cloudflare Worker | `privacy-compliance`, `security-review` |
| §2.4 Analytics, CSP, third-party SDKs | `privacy-compliance`, `security-review` |
| §2.5 Controller + monetization | `privacy-compliance`, `release-deploy` |
| §3 Verification requirement | `testing-strategy`, `definition-of-done` |

## Non-negotiables (summary — `AGENTS.md` governs)

- Full policy text lives only in `legal/`; UI strings stay short.
- `privacy.html` stays public, unauthenticated, with no redirect.
- All three locale files stay in sync (sections, IDs, effective date).
- AI receives wizard inputs only — never saved recipes or Drive files.
- No new storage key, OAuth scope, AI provider, or external origin without a
  policy and CSP update.
- Propose commit, push, PR, deploy, and account changes; wait for approval.

## Verification

Run the checks in `AGENTS.md` §3 and the commands in the `testing-strategy`
skill.
