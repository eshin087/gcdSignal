# Project status · 2026-12-11

## Delivery

GitHub master and the ready production deployment both pointed to `21893e2`
when checked. The illustrated reader and Reddit changes are proposed for
review on `codex/magazine-reader`. Production still runs the previous reader.

## Reader preview

- The Brief leads with an illustrated story in Comfortable mode. Compact
  hides the artwork. Broad, All AI and Brief remain the defaults. Only
  explicit actions change read state.
- Phone navigation tracks the visible column. Library keeps the original
  sans-serif typography, with advanced filters and backups expandable.
- Version comparisons handle different hyphens for the same model release.
  Aggregated articles show the publisher separately from the excerpt credit.
- Deck keeps Reddit, dates matching cached posts and offers community links
  during an outage. The retired RSS path has been removed. Stale publisher
  results allow a recheck after one minute without bypassing upstream caches.

## Verification and remaining risk

139 unit tests, lint, the production build and all five local Chrome suites
passed. Checked 320–1440 px layouts, light and dark themes, focus, storage,
reading actions, cached and cold Reddit failures, custom links and retry.
The phone transfer check used a throttled browser and warm local server.

The public All AI Reddit endpoint returned no items while reporting success.
The local listing returned posts. A cold hosting instance may have no usable
snapshot if the listing fails. Verify hosted access before relying on new
Reddit posts. See [operations](operations.md) for checks and
[feed selection](feed-selection.md) for cache limits.
