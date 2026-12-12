# Architecture map

See [STATUS.md](STATUS.md) for merge/deployment state and
[feed-selection.md](feed-selection.md) for algorithm details.

## Request and reading flow

The reader layout renders Dashboard. Routes select Brief, Deck or Library,
with preferences for bare visits. The main search opens Library. News adapters
run on the server. Saved items, notes and reading history remain in the browser.

| Area | Main files |
| --- | --- |
| App entry, metadata and theme prepaint | [reader](../app/%28reader%29/page.tsx), [layout](../app/layout.tsx), [prepaint](../lib/prepaint.ts), [styles](../app/globals.css) |
| Navigation, settings, refresh and keyboard | [Dashboard](../components/Dashboard.tsx), [Header](../components/Header.tsx), [SettingsDrawer](../components/SettingsDrawer.tsx), [use-dialog](../lib/use-dialog.ts), [use-hotkeys](../lib/use-hotkeys.ts) |
| Brief loading and rendering | [BriefView](../components/BriefView.tsx), [use-brief](../lib/use-brief.ts), [Brief API](../app/api/brief/route.ts), [brief selection](../lib/brief.ts) |
| Deck loading and rendering | [ColumnDeck](../components/ColumnDeck.tsx), [FeedColumn](../components/FeedColumn.tsx), [use-feed](../lib/use-feed.ts), [feed API](../app/api/feeds/[source]/route.ts) |
| Queries and source adapters | [categories](../lib/categories.ts), [feed-request](../lib/feed-request.ts), [source registry](../lib/sources/index.ts), [adapters](../lib/sources/) |
| Relevance, classification and ranking | [AI word list](../lib/ai-lexicon.ts), [relevance](../lib/relevance.ts), [curation](../lib/curation.ts), [recency windows](../lib/recency.ts), [sort](../lib/sort.ts), [stories](../lib/stories.ts), [story-progress](../lib/story-progress.ts) |
| Research library and source inspection | [ResearchScreen](../components/ResearchScreen.tsx), [LibraryView](../components/LibraryView.tsx), [StoryDrawer](../components/StoryDrawer.tsx), [library](../lib/library.ts), [use-library](../lib/use-library.ts) |
| X sources and widgets | [XReadingPanel](../components/XReadingPanel.tsx), [x-links](../lib/x-links.ts) |
| Fetch boundaries and security headers | [safe-fetch](../lib/safe-fetch.ts), [rss-fetch](../lib/rss-fetch.ts), [fetch-helpers](../lib/fetch-helpers.ts), [Next config](../next.config.ts) |

The Brief source roster is separate from visible Deck columns: RSS/Hacker News
load first. The full phase adds YouTube and Papers. Changing a Deck
toggle alone does not change the Brief roster. AI on X has its own discovery
endpoint and appears in Deck only.

[Shared navigation and theme](../app/shell.css) frame all three views.
Brief and Library use document scrolling. Brief holds updates based on
window position. Deck uses the remaining viewport height. Each source is
a native vertical scroll container with a sticky heading and contained
overscroll. Feed refresh checks that column's scroll position.
[Deck](../components/Deck.module.css) sizes the group to the viewport. A
source ID anchors the group across resizes. Keyboard shortcuts and the
source picker can switch to an offscreen source. A source first loads when
it becomes visible and stays mounted across group changes.
[Library](../components/LibraryView.module.css) uses the same page width
and keeps sorting and filtering local.

[Feed image selection](../lib/sources/images.ts) extracts HTTPS media URLs from
publisher metadata and embedded RSS images. It does not fetch article pages.
The browser requests images directly without a referrer. In the
[Folio layout](../app/folio.css), missing or blocked photos fall back to a
[local line drawing](../lib/folio-art.ts) derived from the story URL.

## Browser state and migrations

| Store | Owner | Contract |
| --- | --- | --- |
| gcdsignal:prefs, schema v10 | [use-prefs](../lib/use-prefs.ts) | Source visibility/order, view, filters, display and refresh. Pre-v7 Broad/Brief migration and pre-v8 Bluesky migration run once; later explicit choices persist. |
| gcdsignal:theme | [ThemeToggle](../components/ThemeToggle.tsx), prepaint | Dark by default. The header and Settings share the same light or dark choice. |
| IndexedDB gcdsignal:library, schema v1 | [library](../lib/library.ts), use-library | Story-identity records plus metadata; ordinary items roll off after 30 days/5,000 records. Saved/followed/noted/collection items are exempt. |
| gcdsignal:saved | [library initialization](../lib/library.ts) | Legacy saves migrate; do not delete originals on failed migration. |
| gcdsignal:x-links:v1 | XReadingPanel | Up to 50 links and separate export. Failed saves are retained in this tab across view navigation, not browser reload. |
| gcdsignal:feed-cache:v2 | [feed-cache](../lib/feed-cache.ts) | Shared, bounded response cache. Restoring it skips retired feeds and affected Briefs. |

Library backups are separate from preferences and X-link exports. Changing
story identity affects reading, saving, following and merging, not only the
visible story title. Schema changes need explicit migration checks.

## Cache and health boundaries

API payloads use schemaVersion 2. Inspect health, error and stale as well as the
HTTP status. A 200 response can still represent an unavailable contributor.

Source requests use normalized keys and five-minute server caching. A stale
contributor shortens the result cache to one minute for the next request.
Concurrent loads coalesce within an instance. [server-cache](../lib/server-cache.ts),
[bounded-server-cache](../lib/bounded-server-cache.ts) and
[last-good](../lib/last-good.ts) are bounded process-local stores. They are not
durable or distributed locks. Browser feed caches are separately bounded.

Auto-refresh pauses in background tabs. A scrolled Brief holds replacement data
behind an explicit update control. Public refresh does not bypass upstream
caches. X widgets load only after a click, use their own provider behavior, and
do not enter the news cache or research index.
