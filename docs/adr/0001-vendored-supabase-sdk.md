# ADR 0001 — Vendored Supabase JS SDK

- Date: 2026-12-22
- Status: Accepted (approved in the Phase 1 migration plan)

## Context
Pantry's architecture keeps the client dependency-free and loads external
scripts only after a CSP and policy review. Phase 1 adds Supabase Auth (Google,
PKCE), session refresh, Postgres persistence, and account deletion. Hand-rolling
GoTrue OAuth/PKCE and token refresh is security-sensitive; the official SDK is
the proven option.

## Decision
Vendor a pinned copy of `@supabase/supabase-js` 2.121.0 as a single ESM file
under `vendor/supabase-js/`, commit its MIT license, and import it from our own
origin. No CDN or runtime package manager. The only new network origin is the
Pantry Supabase project URL, added to the CSP `connect-src` in Phase 1.

## Consequences
- The "no runtime dependency" invariant in `docs/ARCHITECTURE.md` changes to
  "no external runtime dependency; vendored libraries are pinned and licensed".
- Updating Supabase requires replacing the vendored file, updating its SHA-256
  note, rerunning tests and the security review.
- Session tokens are persisted by the SDK in `localStorage`; the privacy policy
  must disclose the storage key and retention.
