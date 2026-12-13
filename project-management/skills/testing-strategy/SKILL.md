---
name: testing-strategy
description: Use when adding or changing behavior, or when a task needs verification. Describes the Node test suite, how to run it, the required test types per change, and the manual checks for auth, Drive, AI, and the import path.
---

# Testing Strategy

## Run the suite

```sh
npm test
# equivalent: node --test tests/*.test.mjs
# or: for f in tests/*.test.mjs; do node "$f" || exit 1; done
```

CI (`.github/workflows/ci.yml`) runs `npm test` on push and pull request. CI
only triggers after the user pushes; do not push on your own.

## Current coverage

| Area | File |
| --- | --- |
| Store bulk save / events | `tests/store.test.mjs` |
| Migration | `tests/migration.test.mjs` |
| Categories and subcategories | `tests/categories.test.mjs` |
| Recipe matching / scaling | `tests/recipe.test.mjs` |
| Prompt building | `tests/brainstorm-prompt.test.mjs` |
| Brainstorm API parsing | `tests/brainstorm-api.test.mjs` |
| Brainstorm error mapping | `tests/brainstorm-errors.test.mjs` |
| Quota Durable Object | `tests/quota.test.mjs` |
| Worker end-to-end (mocked) | `tests/worker-brainstorm.test.mjs` |
| HTML escaping | `tests/ui-escape.test.mjs` |
| i18n error/privacy strings | `tests/i18n-errors.test.mjs`, `tests/i18n-privacy.test.mjs` |

## Required tests per change

| Change | Add or confirm |
| --- | --- |
| Pure logic (parsing, scaling, matching, migration) | A unit test for the new branch and the failure case |
| Store mutation / merge / save | A store test for the new behavior and an existing-data case |
| Worker request / quota | A mocked worker test for success, auth failure, and limit |
| UI rendering with user/AI text | A DOM test that asserts escaping, or at minimum an `escapeHtml` call is present |
| Storage key or schema | A migration test and an update to `docs/ARCHITECTURE.md` |
| i18n string | Existence and placeholder tests for all three languages |
| Privacy strings | The limits in `tests/i18n-privacy.test.mjs` still pass |

## Manual checks (not yet automated)

- Guest add/edit/delete, reload, and offline reload.
- Sign in, merge guest recipes into Drive, reload from Drive, sign out.
- Token expiry → reauthenticate → retry save.
- Built-in AI: not a tester, daily limit, cancelled request, malformed output.
- Import a `.txt` and a `.zip`; confirm skipped files are counted.
- Cooking mode: tap, arrow keys, voice (supported browsers), wake lock.
- Installability from the manifest on a supported browser.

## Gaps to close (with approval)

- DOM/XSS tests for `cooking`, `brainstorm`, `profile`, `settings`.
- `auth.js` expiry/restore, `drive.js` 404/retry, `importer.js`/`unzip.js`.
- Import/ZIP size-limit tests once limits exist.
- One end-to-end smoke path (Playwright or manual script).

## Rules

- Do not claim a task is done without running the suite.
- If a test is flaky, fix or quarantine it explicitly; do not ignore it.
- Prefer deterministic tests; mock the network with `tests/helpers/mocks.mjs`.
