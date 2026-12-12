"use client";

import { useEffect, useMemo, useState } from "react";
import { useBrief } from "@/lib/use-brief";
import { briefCard, originLabel, otherReport } from "@/lib/brief-card";
import { signalArt } from "@/lib/folio-art";
import { timeAgo } from "@/lib/fetch-helpers";
import { SOURCE_LABELS } from "@/lib/feeds";
import { stableStoryId } from "@/lib/stories";
import { followedBriefRecords, storyProgress, visibleBriefStory } from "@/lib/story-progress";
import { usePrefs } from "@/lib/use-prefs";
import { useLibrary, useArchiveItems, markRead, setDismissed, toggleFollowStory } from "@/lib/use-library";
import { toggleSaved, useSavedKeys } from "@/lib/use-saved";
import type { BriefStory, CategoryId, FeedItem } from "@/lib/types";
import { useReading } from "./ReadingContext";
import CoveragePanel from "./CoveragePanel";
import { CheckIcon, CommentIcon, RefreshIcon, StarIcon } from "./icons";
import { formatFeedCount } from "./feed-card-style";
import QueueButton from "./QueueButton";

const EMPTY: FeedItem[] = [];
/** Use the publisher's media directly, with a same-size decorative fallback
 * for a missing, tiny or blocked thumbnail. Compact mode skips both. */
function StoryArt({ src, credit, href, title, lead, onRead }: {
  src?: string; credit?: string; href: string; title: string; lead: boolean; onRead: () => void;
}) {
  const [size, setSize] = useState<"full" | "small" | "none" | "portrait">("full");
  const useImage = src?.startsWith("https://") && size !== "none";
  const backdrop = !useImage || size === "small";
  const paths = useMemo(() => backdrop ? signalArt(href) : [], [backdrop, href]);
  return <a className="story-art" data-size={size} href={href} target="_blank" rel="noopener noreferrer"
    onClick={onRead} aria-label={`Open original · ${title}`}>
    {useImage && size === "portrait" && (
      // Reuse the cached image to fill the sides without cropping the subject.
      // eslint-disable-next-line @next/next/no-img-element
      <img className="story-matte" src={src} alt="" aria-hidden="true" referrerPolicy="no-referrer" />
    )}
    {useImage && (
      // Unpredictable feed hosts should never be passed to a server-side image proxy.
      // eslint-disable-next-line @next/next/no-img-element
      <img key="media" className="story-media" src={src} alt="" loading={lead ? "eager" : "lazy"} referrerPolicy="no-referrer"
        decoding="async" fetchPriority={lead ? "high" : "low"} onError={() => setSize("none")}
        onLoad={({ currentTarget }) => {
          if (currentTarget.naturalWidth < 80 || currentTarget.naturalHeight < 45) setSize("none");
          else if (currentTarget.naturalWidth < 260) setSize("small");
          else if (currentTarget.naturalWidth / currentTarget.naturalHeight < 1.5) setSize("portrait");
        }} />
    )}
    {useImage && credit && <span className="story-credit">Image via {credit}</span>}
    {backdrop && <svg aria-hidden="true" viewBox="0 0 600 240" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth="1.4">
      {paths.map((d, i) => <path key={i} d={d} />)}
    </svg>}
  </a>;
}

/** "6h ago" within the window; the exact time stays in the element's title. */
function agoLabel(iso: string): string {
  const ago = timeAgo(iso);
  return ago === "now" ? "Just now" : /^\d+[mhd]$/.test(ago) ? ago + " ago" : ago;
}
/** Re-renders each minute, so an age stays true while the Brief sits open with auto-refresh off. */
function StoryTime({ iso }: { iso: string }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((tick) => tick + 1), 60_000);
    return () => clearInterval(id);
  }, []);
  return <time dateTime={iso} title={new Date(iso).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}>{agoLabel(iso)}</time>;
}
export default function BriefView({ refreshKey, category, onFocus, focusActive = false }: { refreshKey: number; category: CategoryId; onFocus?: (trigger: HTMLElement) => void; focusActive?: boolean }) {
  const { prefs, setPrefs } = usePrefs();
  const [windowHours, setWindowHours] = useState<24 | 72>(24);
  const [filter, setFilter] = useState<"new" | "unread" | null>(null);
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [windowHours]);
  const { data, status, error, refetch, pending, apply } = useBrief(refreshKey, windowHours, () => window.scrollY > 80, category);
  const library = useLibrary();
  const saved = useSavedKeys();
  const read = useReading();
  const allItems = useMemo(() => data?.top10.flatMap((story) => story.members ?? []) ?? EMPTY, [data]);
  useArchiveItems(allItems);
  const records = useMemo(() => new Map(library.records.map((r) => [r.storyId, r])), [library.records]);
  const stories = useMemo(() => (data?.top10 ?? []).flatMap((story): BriefStory[] => {
    const visible = visibleBriefStory(story, prefs, category, records, windowHours);
    return visible ? [visible] : [];
  }), [data, prefs, category, records, windowHours]);
  const arrivalBoundary = library.previousVisitAt === null ? null : library.sessionStartedAt;
  const progress = stories.map((story) => storyProgress(story, records, arrivalBoundary));
  const completed = progress.filter((item) => item.read).length;
  const arrivals = progress.filter((item) => item.isNew).length;
  const offer = arrivals > 0 ? "new" : "unread";
  const display = stories.map((story, i) => ({ story, state: progress[i] }))
    .filter(({ state }) => filter === "new" ? state.isNew : filter !== "unread" || !state.read);
  const snapshotAt = data?.fetchedAt ? Date.parse(data.fetchedAt) : library.sessionStartedAt;
  const followed = followedBriefRecords(library.records, prefs, library.followedTerms, snapshotAt);
  const timeLabel = data && new Date(snapshotAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

  return <main className="feed-scroll" aria-label="Essential Brief">
    <div className="reader-page mx-auto px-4 pb-12 sm:px-6" data-density={prefs.density}>
      <div className="brief-toolbar">
        <div className="brief-heading">
          <h1><svg className="folio-bot" viewBox="0 0 32 26" fill="currentColor" aria-hidden="true" shapeRendering="crispEdges">
              <path d="M14 0h4v4h-1v3h8v2h3v5h3v6h-3v3h-3v2H7v-2H4v-3H1v-6h3V9h3V7h8V4h-1Z" />
              <path fill="var(--paper)" d="M7 11h18v10H7Z" />
              <path d="M10 13h3v4h-3zm9 0h3v4h-3zm-5 5h4v2h-4z" />
            </svg>
            {windowHours === 24 ? "Today in AI" : "Last 72 hours"}
          </h1>
          <p className="reader-eyebrow">Last {windowHours}h{timeLabel && ` · Checked ${timeLabel}`}</p>
        </div>
        {stories.length > 0 && <div className="folio-progress">
          <div aria-hidden="true">{progress.map((item, i) => <span key={i} data-read={item.read} />)}</div>
          {completed} of {stories.length} read
        </div>}
        <div className="brief-tools">
          {stories.length > 0 && completed === stories.length && !filter
            ? <span role="status" className="catchup caught-up"><CheckIcon className="size-4" />All caught up</span>
            : (stories.length > 0 || filter) && <button className="catchup" aria-pressed={!!filter}
            title={filter ? "Show the complete Brief" : offer === "new" ? "Only stories new since your last visit" : "Show unread stories"}
            onClick={() => setFilter(filter ? null : offer)}>
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M14 1 3 14h8l-1 9 11-13h-8Z"/></svg>
            {filter ? "All stories" : offer === "new" ? `${arrivals} new since last visit` : `${stories.length - completed} unread`}
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>
          </button>}
          {onFocus && <button hidden={focusActive} className="story-icon" aria-label="Focus Brief" title="Focus Brief" onClick={(event) => onFocus(event.currentTarget)}>
            <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5" /></svg>
          </button>}
          <button className="story-icon" aria-label="Refresh" title="Refresh" onClick={() => refetch()} disabled={status === "loading"}><RefreshIcon className={status === "loading" ? "h-4 w-4 animate-spin" : "h-4 w-4"} /></button>
        </div>
        <CoveragePanel health={data?.health} stale={data?.stale || Boolean(error && data)} fetchedAt={data?.fetchedAt} phase={data?.phase} />
      </div>
      {prefs.contentMode === "builder" && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-950/30">Builder filter is on. <button className="underline" onClick={() => setPrefs((p) => ({ ...p, contentMode: "broad" }))}>Show broad AI news</button></p>}
      {pending && <div className="fixed bottom-6 left-1/2 z-20 -translate-x-1/2 rounded-full bg-black shadow-lg"><button className="action-button reader-primary shadow-md" onClick={() => { apply(); window.scrollTo({ top: 0, behavior: "instant" }); }}>New coverage available · Update brief</button></div>}
      {status === "loading" && <div role="status" className="space-y-6 py-6"><p className="text-sm text-zinc-600 dark:text-zinc-400">Gathering reporting and original sources…</p>{[1, 2, 3].map((n) => <div key={n} className="space-y-3"><div className="skeleton h-5 w-4/5" /><div className="skeleton h-4 w-full" /><div className="skeleton h-4 w-2/3" /></div>)}</div>}
      {error && <p role="status" className="my-4 text-sm text-amber-800 dark:text-amber-300">Could not refresh all coverage. {data ? "Your cached brief remains available." : "Try again shortly, or open your Library."}</p>}
      <div className="folio-grid">
        {display.map(({ story, state }, index) => {
          const members = story.members!;
          const first = members[0];
          const storyId = stableStoryId(first);
          const record = records.get(storyId);
          const { read: readAlready, additional, isNew: fresh } = state;
          const isSaved = saved.has(storyId);
          const card = briefCard(story);
          const published = story.firstPublishedAt ?? first.timestamp;
          const kind = first.curation?.kind ?? "News";
          const href = story.primaryUrl ?? story.url;
          const media = story.thumbnail ? members.find((member) => member.thumbnail === story.thumbnail) : undefined;
          const credit = media && media !== first ? media.sourceMeta ?? SOURCE_LABELS[media.source] : undefined;
          const openOriginal = () => markRead(members);
          const discussion = members.find((member) => member.url === story.discussUrl);
          const alternate = otherReport(members);
          return <article key={story.id} data-item-key={story.id} data-kind={kind} data-lead={index === 0} tabIndex={-1} data-read={readAlready} className="brief-story">
            <div className="story-byline">
              <span className="story-kind">{kind}</span>
              {fresh && <span>New to you</span>}
              {additional && <span>Additional coverage</span>}
              <span className="edition-rank">{String(index + 1).padStart(2, "0")}</span>
            </div>
            {prefs.density !== "compact" && <StoryArt key={story.thumbnail} src={story.thumbnail} credit={credit} href={href}
              title={story.title} lead={index === 0} onRead={openOriginal} />}
            <h2><a href={href} target="_blank" rel="noopener noreferrer" onClick={openOriginal}>{story.title}</a></h2>
            {card?.excerpt && <p className="reader-excerpt">{card.excerpt.text.slice(0, 450)}</p>}
            <div className="story-evidence">
              <div>
                <a className="story-origin" href={href} target="_blank" rel="noopener noreferrer" onClick={openOriginal}>{card?.origin ?? SOURCE_LABELS[first.source]} <span aria-hidden>↗</span></a>
                <StoryTime iso={published} />
                {card?.excerpt && card.excerpt.credit !== card.origin && <span>Excerpt · {card.excerpt.credit}</span>}
              </div>
              <div>
                <button onClick={() => read(members)} aria-label={`Source coverage for ${story.title}`}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m9 15 6-6m-5-2 3-3a5 5 0 0 1 7 7l-3 3m-3 3-3 3a5 5 0 0 1-7-7l3-3"/></svg>
                  {card?.publishers ? `${card.publishers} ${card.publishers === 1 ? "source" : "sources"}` : "Sources"}
                </button>
                {alternate && <a href={alternate.externalUrl ?? alternate.url} target="_blank" rel="noopener noreferrer" onClick={openOriginal}>{originLabel(alternate)} ↗</a>}
                {card?.points && <span>{formatFeedCount(card.points.count)} {card.points.count === 1 ? "point" : "points"} on {SOURCE_LABELS[card.points.platform]}</span>}
                {card?.comments && (discussion?.comments === card.comments
                  ? <a href={discussion.url} target="_blank" rel="noopener noreferrer"><CommentIcon />
                    {formatFeedCount(card.comments)} {card.comments === 1 ? "comment" : "comments"} ↗</a>
                  : <button onClick={() => read(members)} aria-haspopup="dialog"><CommentIcon />
                    {formatFeedCount(card.comments)} {card.comments === 1 ? "comment" : "comments"}</button>)}
              </div>
            </div>
            <div className="story-foot">
              <div className="story-controls">
                <button className="read-toggle" aria-pressed={readAlready} onClick={() => markRead(members, !readAlready)}>
                  <CheckIcon className="h-4 w-4" />{readAlready ? "Mark unread" : "Mark read"}
                </button>
                <button className="story-icon" aria-label={isSaved ? "Remove from saved" : "Save story"} title={isSaved ? "Remove from saved" : "Save story"} aria-pressed={isSaved} onClick={() => toggleSaved(first)}><StarIcon className="h-4 w-4" filled={isSaved} /></button>
                <QueueButton variant="icon" id={`feed:${storyId}`} title={story.title} url={href} source={first.sourceMeta ?? SOURCE_LABELS[first.source]} />
              </div>
              <details data-story-details>
                <summary className="brief-summary">Details<span className="sr-only"> for {story.title}</span></summary>
                <div className="story-details-body">
                  <button className="story-action" onClick={() => read(members)}>Sources & discussion</button>
                  <button className="story-action" aria-pressed={Boolean(record?.followedAt)} onClick={() => toggleFollowStory(first)}>{record?.followedAt ? "Following" : "Follow story"}</button>
                  <button className="story-action" onClick={() => members.forEach((item) => setDismissed(item, true))}>Dismiss</button>
                </div>
                <div className="space-y-2 pb-3">
                  {!!story.platforms?.length && <p>Discussed on {story.platforms.map((platform) => SOURCE_LABELS[platform]).join(", ")}</p>}
                  <ul className="list-inside list-disc space-y-1">{(story.reasons ?? ["Selected from recent AI reporting."]).map((reason) => <li key={reason}>{reason}</li>)}</ul>
                  <p>Rules select these stories. Check the sources to verify claims.</p>
                </div>
              </details>
            </div>
          </article>;
        })}
      </div>
      {status !== "loading" && display.length === 0 && <div className="rounded-xl border border-dashed border-zinc-300 px-5 py-10 text-center dark:border-zinc-700">
        <h2 className="text-lg font-semibold">{filter ? "You’re caught up on this brief" : "No matching developments in this window"}</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{filter ? "Choose All stories to revisit this edition or check Deck for more reporting." : "We won’t fill the list with unrelated posts. Try a longer window, another category, or the source deck."}</p>
      </div>}
      {status !== "loading" && <div className="py-6 text-center">
        <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">{display.length ? "End of this edition." : "Broader coverage remains available."}</p>
        <button className="action-button" onClick={() => { setWindowHours(windowHours === 24 ? 72 : 24); setFilter(null); }}>{windowHours === 24 ? "Expand to the last 72 hours" : "Return to the last 24 hours"}</button>
      </div>}
      {!!followed.length && <section className="mt-4 rounded-xl bg-zinc-100 p-5 dark:bg-zinc-900">
        <h2 className="text-lg font-semibold">Following</h2><p className="mb-3 mt-1 text-xs text-zinc-600 dark:text-zinc-400">Recent stories from your collected items, matching followed stories, companies, and topics.</p>
        {followed.map((r) => <button key={r.storyId} className="block w-full border-t border-zinc-200 py-3 text-left text-sm hover:underline dark:border-zinc-800" onClick={() => read([r.item])}>{r.item.title}</button>)}
      </section>}
      <aside className="mt-8 text-xs text-zinc-600 dark:text-zinc-400"><p className="mb-2 font-medium">Direct newsrooms · external links, not live integrations</p><div className="flex gap-4"><a href="https://www.anthropic.com/news" target="_blank" rel="noopener noreferrer" className="underline">Anthropic ↗</a><a href="https://blogs.microsoft.com/ai/" target="_blank" rel="noopener noreferrer" className="underline">Microsoft AI ↗</a></div></aside>
    </div>
  </main>;
}
