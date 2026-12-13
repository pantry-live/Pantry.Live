---
name: frontend-architecture
description: Use when adding or refactoring UI code under js/ and js/views/. Enforces module boundaries, safe rendering, the view lifecycle, line budgets, and the executed module layout for the cooking, brainstorm, and i18n modules.
---

# Frontend Architecture

## Layering

```
views (render) → store (state) → I/O (drive/auth/ai-auth)
```

- A view must not import another view.
- I/O modules must not import views or the store (the store imports them).
- Shared UI helpers live in `js/ui.js`; domain helpers in `js/recipe.js`,
  `js/importer.js`, `js/exchange.js`.
- `ctx` passed to a view is the only navigation surface (`navigate`,
  `openScreen`, `closeScreen`, `setBack`, `rerender`, `updateChrome`,
  `showTutorial`, `signOut`).

## View lifecycle

- Export `render(container, ctx)`.
- Optionally return a `cleanup` function; the app calls it before mounting the
  next view. Remove listeners, close overlays, release wake locks.
- Re-render by replacing `container` content, not by mutating sibling views.
- Keep transient view state in the module; reset it in `render` or `cleanup`.

## Safe rendering

- Interpolated strings must use `escapeHtml` from `js/ui.js`.
- Prefer `textContent` and DOM creation for user or AI content.
- Do not pass untrusted HTML to `openModal({ body })`.
- When adding a template, assume every `${...}` of user data is an XSS sink
  until escaped.

## Module budgets

- Target ≤ ~400 lines per focused module; coordinators stay thin.
- Largest modules after the executed split: `views/cooking-list.js` (~530),
  `views/brainstorm-wizard.js` (~520), `i18n/strings.*.js` (~450). Keep them
  single-purpose; split further only with approval.

## Module layout (executed)

- `views/cooking.js` — coordinator: state, paint, routing, event delegation.
  Composes `cooking-list.js`, `cooking-detail.js`, `cooking-form.js`,
  `cooking-overlay.js`, `cooking-shared.js`.
- `views/brainstorm.js` — coordinator: AI session notice, re-render, context
  wiring. Composes `brainstorm-home.js`, `brainstorm-wizard.js`,
  `brainstorm-prompt-view.js`, `brainstorm-run.js`, `brainstorm-result.js`,
  `brainstorm-state.js`.
- `js/i18n.js` — barrel re-exporting `i18n/state.js`, `i18n/translate.js`,
  `i18n/categories.js`, `i18n/content.js`; dictionaries live in
  `i18n/strings.{nl,en,de}.js`.

A tab coordinator may compose sibling modules within the same tab. A tab view
must not import another tab view. Keep public entry points (`render`, `reset`)
and the `js/i18n.js` barrel stable.

## Styling

- One stylesheet today (`css/styles.css`). Add component sections; do not add
  inline styles for new UI.
- Respect the existing design tokens, light/dark theme, and
  `prefers-reduced-motion`.

## Invariants

- No framework, bundler, or runtime dependency.
- Navigation stays a simple tab/screen switch.
- Store is the only place that mutates persisted data.
