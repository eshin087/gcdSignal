# Project status · 2026-12-12

## Delivery

Folio builds on [PR #25](https://github.com/eshin087/gcdSignal/pull/25),
which retired Reddit as a live source. The release branch is
[`codex/folio-reader`](https://github.com/eshin087/gcdSignal/pulls?q=is%3Apr+head%3Acodex%2Ffolio-reader).
Use the merge commit and Vercel's production target to verify delivery to
[the public reader](https://gcdsignal.vercel.app).

## Folio reader

- Folio opens in black with amber accents. An existing light preference
  carries over. Security cards use red in both themes.
- Brief fills the page. Publisher images and headlines link to the original.
  Local line art covers missing images. Compact skips artwork. Filter to new
  or unread stories and expand source coverage without leaving the page.
- Deck fits the window. Scroll within a source to read more while the
  surrounding columns and headers stay in place. AI on X lives in Deck.
- Library retains Geist and adds sorting and counts for saved filters.
  Broad, All AI and Brief remain the defaults for new readers.

## Verification

143 unit tests, lint, a production build and five local Chrome suites passed.
Fixture checks include scroll limits, short feeds, keyboard focus and saved
positions. Live-feed checks covered independent column scrolling on desktop
and phone layouts, including 320px.
Feed availability and image counts change as publishers refresh.
See [operations](operations.md) and [feed selection](feed-selection.md).
