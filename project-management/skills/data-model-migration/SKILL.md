---
name: data-model-migration
description: Use when changing recipe or settings fields, storage keys, the Drive file format, or normalization and migration logic. Keeps DATA_VERSION, normalizeData, the three storage layers, and the privacy policy consistent.
---

# Data Model and Migration

## Canonical shape

`DATA_VERSION = 1` in `js/store.js`. Normalized data:

```json
{
  "version": 1,
  "recipes": [
    {
      "id": "uuid",
      "title": "string",
      "category": "breakfast|lunch|dinner|dessert|snack|not sorted",
      "subcategory": "string",
      "ingredients": "string (one per line)",
      "steps": "string (one per line)",
      "baseServings": 2,
      "createdAt": "ISO",
      "updatedAt": "ISO"
    }
  ],
  "categories": ["..."],
  "subcategories": {},
  "settings": {
    "language": "nl|en|de",
    "languageConfirmed": false,
    "welcomeSeen": false,
    "tutorialSeen": false,
    "units": "metric|us"
  },
  "updatedAt": "ISO"
}
```

## Storage layers

| Key | Storage | Notes |
| --- | --- | --- |
| `pantry.guest.v1` | `localStorage` | Guest data and a local mirror of Drive data |
| `pantry.guest.owner.v1` | `localStorage` | Account subject that owns the local copy |
| `pantry.cache.v1.<sub>` | `localStorage` | Per-account Drive cache |
| `pantry.session.v1` | `sessionStorage` | Drive token, expiry, profile |
| `pantry_session_open` | `sessionStorage` | Splash/session marker |

Any new key is a privacy-policy change. See `privacy-compliance`.

## Migration rules

- `normalizeData` must accept old and missing fields and never throw.
- `migrateCategory` / `migrateSubcategory` map historical labels to fixed keys.
- Changing the shape requires: bump `DATA_VERSION`, write a migration, add a
  test in `tests/migration.test.mjs`, and update the data shape in
  `docs/ARCHITECTURE.md` and the policy if the data collected changes.
- Never silently drop user data. If a field is removed, document it.

## Merge behavior

- Signing in merges guest recipes into Drive; Drive recipes are never
  overwritten.
- Deduplicate by `id`, then by normalized title.
- Local merge happens only when the same account (or no prior owner) signs in.

## Checklist

- [ ] `normalizeData` handles the change and old data.
- [ ] Both guest and Drive save paths still round-trip.
- [ ] Merge and offline paths still work.
- [ ] Migration test added or updated.
- [ ] Architecture doc and privacy policy updated if keys or fields changed.
- [ ] Full test suite passes.
