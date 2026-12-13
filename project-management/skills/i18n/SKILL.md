---
name: i18n
description: Use when adding or editing user-facing text, languages, categories, tutorial or manual content, or voice commands. Keeps Dutch, English, and German complete and keeps legal text out of js/i18n.js and js/i18n/**.
---

# Internationalization

The app ships Dutch (`nl`), English (`en`), and German (`de`). UI dictionaries
live in `js/i18n/strings.{nl,en,de}.js` and are re-exported through the
`js/i18n.js` barrel; full legal text lives only in `legal/`.

## Rules

- Add every new string to **all three** dictionaries, same key path.
- Never add full legal or privacy text to `js/i18n.js` or `js/i18n/**`
  (including `js/i18n/strings.*.js`). Only short UI affordances
  (`privacy.title`, `privacy.openFullPolicy`, `privacy.backToApp`,
  `privacy.loading`) and the brief manual `privacy` section (< 600 characters).
- Keep placeholders identical across languages (`{count}`, `{current}`,
  `{total}`, `{name}`, …).
- Do not auto-translate recipe content; only UI and generated prompts.
- Category and subcategory labels are fixed keys with per-language labels. Use
  `migrateCategory` / `migrateSubcategory` for stored values.
- Voice commands live in `VOICE_COMMANDS` / `BACK_COMMANDS`; add all languages.

## Adding a string

1. Choose a key under the right namespace (`common`, `cooking`, `brainstorm`, …).
2. Add `nl`, `en`, and `de` values to `js/i18n/strings.nl.js`,
   `js/i18n/strings.en.js`, and `js/i18n/strings.de.js`.
3. Use it through `t("namespace.key")`.
4. Run `npm test`; `tests/i18n-errors.test.mjs` and
   `tests/i18n-privacy.test.mjs` enforce completeness and limits.

## Categories

- `CATEGORY_KEYS`: `breakfast`, `lunch`, `dinner`, `dessert`, `snack`, plus the
  `not sorted` fallback.
- Subcategories are fixed per category. Do not hard-code translated labels in
  logic; use `categoryLabel` / `subcategoryLabel`.

## Privacy

If a string mentions data, storage, Google, AI, or retention, confirm it matches
the policy and load `privacy-compliance`. The manual privacy section must not
duplicate the full policy.

## Checklist

- [ ] Key exists in `nl`, `en`, `de`.
- [ ] Placeholders match across languages.
- [ ] No legal paragraphs added to `js/i18n.js` or `js/i18n/**`.
- [ ] Manual privacy section under 600 characters.
- [ ] Tests pass.
