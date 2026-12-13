---
name: accessibility-ux
description: Use when building or reviewing dialogs, navigation, forms, cooking mode, toasts, or motion. Checks focus management, ARIA, keyboard support, reduced motion, and mobile behavior.
---

# Accessibility and UX

## Checklist

### Dialogs and overlays

- Use `openModal` from `js/ui.js`; it traps focus, restores it, closes on Escape
  (when closable), and locks scroll.
- Every dialog has an accessible name (`aria-labelledby` or `aria-label`).
- Do not stack focus traps. Close a notice before opening the policy modal.

### Keyboard

- All interactive elements are reachable and operable by keyboard.
- Cooking mode supports arrow keys and Escape.
- Do not rely on hover only.

### ARIA and semantics

- Use real buttons and links, not clickable `div`s.
- Use `aria-pressed` for toggles, `aria-current` for navigation, `role="status"`
  / `aria-live` for toasts and progress.
- Form inputs have labels.

### Motion and theme

- Respect `prefers-reduced-motion` (the splash already does).
- Support light and dark theme via existing tokens.
- Keep focus visible.

### Mobile

- Respect safe-area insets (`viewport-fit=cover`).
- The keyboard state class (`keyboard-open`) should keep the focused field
  visible.
- Tap targets are large enough and not overlapped by the tab bar.

### Content

- Text is translated; do not hard-code strings.
- Error messages are actionable. See `i18n`.

## Manual checks

- Open and close every modal with keyboard only.
- Tab through each screen; confirm focus order and no traps outside dialogs.
- Run with reduced motion enabled.
- Test at 320 px wide and with a soft keyboard open.
- Test cooking mode with tap, arrows, and voice (supported browsers).

## Report

List what was checked, any issues found with `file:line`, and what remains
manual. Do not claim full WCAG compliance without an audit.
