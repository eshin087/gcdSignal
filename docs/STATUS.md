# Project status · 2026-12-11

## Delivery

GitHub master and the ready production deployment both pointed to `21893e2`
when checked. Draft PR #25 on `codex/magazine-reader` includes the illustrated
reader and removes the Reddit integration. Production still runs the previous reader.

## Reader preview

- The Brief leads with an illustrated story in Comfortable mode. Compact
  hides the artwork. Broad, All AI and Brief remain the defaults. Only
  explicit actions change read state.
- Phone navigation tracks the visible column. Library keeps the original
  sans-serif typography, with advanced filters and backups expandable.
- Version comparisons handle different hyphens for the same model release.
  Aggregated articles show the publisher separately from the excerpt credit.
- AI News leads the default Deck. Existing readers retain their remaining
  column order. Retired Reddit columns and cached Briefs containing Reddit
  no longer load. Older Library records and backups remain readable.
- Stale publisher results allow a recheck after one minute without bypassing
  upstream caches.

## Verification

138 unit tests, lint, the production build and all five local Chrome suites
passed. Checks covered 320–1440 px layouts, light and dark themes, focus,
storage, reading actions and migration of custom feeds. The local full Brief
returned ten stories. The retired feed endpoint returned HTTP 400.
See [operations](operations.md) and [feed selection](feed-selection.md).
