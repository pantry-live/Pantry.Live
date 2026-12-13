---
name: definition-of-done
description: Use before declaring any Pantry Live task complete. The single checklist for tests, verification, privacy and security checks, documentation, and explicit approval for irreversible steps.
---

# Definition of Done

Do not mark a task complete until every applicable item is true and evidenced.

## Checklist

- [ ] **Scope** — the change matches the request; no unrelated edits.
- [ ] **Tests** — `npm test` passes. New behavior has a test, or the reason it
      cannot is stated.
- [ ] **Privacy** — if `AGENTS.md` §2 triggers fired, `privacy-compliance`
      passed: locale sync, effective date, technical accuracy, public privacy
      page, i18n privacy test.
- [ ] **Security** — if rendering/CSP/auth/Worker/import changed,
      `security-review` passed: escaping, headers, least privilege, secrets,
      abuse limits.
- [ ] **Data** — schema/storage changes have a migration and an architecture
      doc update.
- [ ] **i18n** — new strings exist in `nl`, `en`, `de`; no legal text in
      `js/i18n.js` or `js/i18n/**`.
- [ ] **Accessibility** — dialogs and keyboard behavior checked for UI changes.
- [ ] **Docs** — `README.md`, `docs/ARCHITECTURE.md`, `docs/THREAT-MODEL.md`,
      and `AGENTS.md` remain accurate.
- [ ] **No secrets** — secret scan clean.
- [ ] **Approval** — commit, push, PR, deploy, and external changes are
      proposed, not executed, until the user approves.

## Evidence to include in the final report

- Files changed.
- Commands run and results (test count/pass, lint if configured).
- Privacy/security findings and residual risks.
- Anything deferred and why.

## Stop conditions

Stop and ask before proceeding if:

- A change would touch OAuth scopes, storage keys, AI providers, CSP origins,
  controller details, monetization, or legal text.
- Tests fail and the fix is not obvious.
- The change would require a large refactor to do safely.
- An irreversible action (commit, push, deploy, DNS, account change) is needed.
