# Reading guide

How the reader is laid out, where its sources come from, and what it keeps in your browser. Moved here from the README so that it stays short. Selection and ranking rules are in [feed-selection.md](feed-selection.md); X discovery is in [x-discovery.md](x-discovery.md).

## Reading workflow

- **Addresses:** the Brief is `/`, the Deck `/deck` and the Library `/library`; `?cat=<category>` (for example `/deck?cat=research`) picks the topic row. Header and topic links update the address, so the back button, bookmarks and shared links all work. A bare address with no `?cat=` opens your stored topic, and `/` opens whichever view you used last.
- **Appearance** starts in dark mode. Use the sun or moon in the header to switch themes. The gear opens Settings. Choose **Compact** to hide Brief images and Deck excerpts.
- **Today in AI** shows up to ten stories from the last 24 hours. Expand to 72 hours for more coverage. Select a headline or picture to open the original. Each card shows its publisher, time, available excerpt and reporting or discussion counts. The source count opens coverage. **Details** expands the excerpt and shows selection reasons. The amber button filters to **new since last visit** when new stories are available, or to **unread** otherwise. Choose **All stories** to return to the full list.
- **Feed images** load from publishers and may come from another report on the same story. Small images keep their original size. A decorative line pattern fills gaps when an image is missing or blocked.
- **Deck** shows one to three sources at a time. Point at a column and scroll or swipe within it to read more. The header and other columns stay put. Use the source names or arrows to change the group. Settings lets you choose, reorder and add feeds. The byline has the publisher and time. Use **Sources** for related reports, the comment count for discussion or the link icon to copy the original URL.
- **Focus** isolates a Brief or Deck column without changing its reading position. The star saves an item to Library. The bookmark adds it to Must read.
- **Must read:** add any news, research or X link to one short browser-local queue with the bookmark icon on its row. **Done** removes it from the queue only; Library saves and X bookmarks remain unchanged. The queue has its own JSON backup.
- **Library** lets you sort by newest, oldest or recently collected and search fetched stories and saves by text, source, topic, content type, publication date, collection and read/saved/followed state. Keep notes, collections, saved searches and followed company/topic terms. This searches collected feed text and notes, not the whole web or full articles.
- **Read deliberately:** save, mark read/unread, dismiss and follow a story. The Following section uses collected items and does not replace essential news with a personalized bubble.
- **See coverage:** the Brief first loads news/RSS and Hacker News, then enriches the list with other configured sources. Retrieval time, stale results and partial publisher/source failures are shown separately. Updates wait behind an "Update brief" control when you are reading farther down the page.

The default is **Brief + All AI**, not Builder. Selection uses transparent rules and source evidence, not a paid language-model classifier. It is a best-effort reading aid, not a guarantee that every important story is covered.

## Sources and optional configuration

Server adapters normalize source data into feed items. Availability, metrics and coverage vary; no source supplies an exhaustive view of AI news.

- **AI News:** curated editorial RSS plus verified primary feeds including OpenAI, Google AI, Google Research and Hugging Face. Techmeme's curated headlines are credited to the publisher each one links, not to Techmeme. Anthropic and Microsoft AI newsroom links are provided as direct links, not claimed as live feed integrations.
- **YouTube:** an optional YOUTUBE_API_KEY enables API search; curated channel RSS is the fallback. Quotas and channel availability still apply.
- **Hacker News:** the past week's stories that drew real attention plus the live front page, filtered by the AI rules. Topic columns add a keyword search.
- **Bluesky:** an optional Deck source, disabled by default and excluded from the Brief because of recurring connection errors. Explicit custom feeds and a later choice to enable its column remain available.
- **Papers / GitHub / 4chan:** optional Deck columns. GitHub shows recently active repositories ranked by existing stars, not measured star growth. Papers combine Hugging Face and arXiv, and a featured paper is dated by the day it was featured; 4chan is text-only, opt-in and hidden by default.

Custom feeds support RSS URLs, YouTube channels, GitHub/Hacker News/Bluesky searches and 4chan boards. Their explicitly chosen scope is kept across topic changes; author/outlet mutes still apply.

AI News opens first in the default Deck. Existing readers keep their order and visibility choices for remaining feeds. Older Reddit posts remain available in the Library and its backups.

Use `.env.example` for optional server credentials. Never place secrets in client-prefixed variables or commit your local environment file.

### X: automatic discovery and saved sources

**AI on X** in Deck finds AI-related X links shared on Hacker News and in Latent Space's public AI coverage. No handles or credentials are needed. Choose the source in Deck to read it, or use Settings to move or hide it.

**Popular** uses source discussion activity, recency and cross-source selection; it does not measure X-wide virality. Hacker News comments remain labeled as HN discussion; free discovery does not supply X views, likes or replies. Filter by text or sharing date, inspect why a post appears, and save links for later. Descriptions and dates belong to the citing source; the original post may be older or unavailable.

Open **Details**, then choose **Load post from X** to view an original post in a dialog, or **Open on X**. The widget or original page may display X's current engagement counts, but Signal does not copy or rank by those counts. The X column's bookmark icon opens **Saved sources**, retaining public profiles, lists and individual posts with click-to-load widgets. X is contacted only after those actions; embedding may be blocked or require sign-in.

This uses public source APIs/RSS and optional official embeds. There is no paid X API, unofficial X scraper, new account, or scheduled job. Discovery is cached and may lag source coverage. The panel keeps up to 50 link bookmarks locally, with its own export separate from Library backups.

## Local data and backups

The Library uses IndexedDB in this browser. Ordinary collected items expire after 30 days without being fetched again and are capped at 5,000 records. Saved, followed, noted or collection-assigned items are excluded from automatic pruning. This is application behavior, not protection against clearing browser data, private-mode cleanup or storage eviction. Must read uses a separate local store, keeps up to 200 items, and never evicts Library records. Its unencrypted JSON exports include titles, URLs, source labels, internal story identities and exact added-at timestamps, which can reveal reading interests and timing.

In Library, **More filters** reveals source, topic, type and date. The summary keeps active choices visible when collapsed.

Open **Backups** in Library and choose **Export backup** regularly. Versioned JSON backups include stories, reading/saved/follow states, notes, collections, saved searches and followed terms. Imports validate and merge up to 25 MB and 20,000 records. Store backups privately. The files are unencrypted and exclude preferences and separate X bookmarks.

Legacy localStorage saves migrate to IndexedDB. If queue storage cannot be read, the app preserves visible changes in memory and offers a clearly labeled recovery export; it may not contain unreadable stored entries. Export before closing the tab. There is no automatic cross-device account sync.
