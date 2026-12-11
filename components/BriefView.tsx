"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useBrief } from "@/lib/use-brief";
import { briefAttribution, briefCard } from "@/lib/brief-card";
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
import { RefreshIcon, StarIcon } from "./icons";
import { formatFeedCount } from "./feed-card-style";
import QueueButton from "./QueueButton";

const EMPTY: FeedItem[] = [];
/** Original topic illustrations, never evidence or photos of the reported event.
 * Use each plate once per edition, even if several adjacent stories share a beat. */
function editionArt(stories: BriefStory[]) {
  const used = new Set<string>();
  return stories.map((story) => {
    const kind = story.members?.[0].curation?.kind;
    const topic = kind === "Security" ? "privacy"
      : /\b(chips?|gpu|processors?|semiconductor|compute|data cent(?:er|re)s?)\b/i.test(story.title) ? "computing"
      : /\b(investment|funding|acquisition|billion|profit|shares|valuation)\b/i.test(story.title) ? "industry"
      : kind === "Research" ? "research"
      : kind === "Tool" || kind === "Tutorial" ? "computing"
      : kind === "Release" ? "intelligence" : "announcement";
    const candidates = [topic, ...(kind === "Release" ? ["announcement"] : []), "intelligence"];
    const name = candidates.find((option) => !used.has(option));
    if (name) used.add(name);
    return name;
  });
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
  const [catchupOnly, setCatchupOnly] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => { scroll.current?.scrollTo({ top: 0, behavior: "instant" }); }, [category, windowHours]);
  const { data, status, error, refetch, pending, apply } = useBrief(refreshKey, windowHours, () => (scroll.current?.scrollTop ?? 0) > 80, category);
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
  const isNew = (story: BriefStory) => storyProgress(story, records, arrivalBoundary).isNew;
  const display = catchupOnly ? stories.filter(isNew) : stories;
  const art = prefs.density === "compact" ? [] : editionArt(display);
  const snapshotAt = data?.fetchedAt ? Date.parse(data.fetchedAt) : library.sessionStartedAt;
  const followed = followedBriefRecords(library.records, prefs, library.followedTerms, snapshotAt);
  const dateLabel = new Date(snapshotAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

  return <main ref={scroll} className="feed-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label="Essential Brief">
    <div className="reader-page mx-auto px-4 pb-12 sm:px-6" data-density={prefs.density}>
      <div className="brief-toolbar">
        <div className="brief-heading">
          <h1>The essential Brief</h1>
          <p className="reader-eyebrow">{dateLabel} · Last {windowHours}h</p>
        </div>
        <div className="brief-tools">
          <button className="catchup" aria-pressed={catchupOnly} title="Only stories new since your last visit" onClick={() => setCatchupOnly(!catchupOnly)}>
            <span aria-hidden className="catchup-switch" />Since last visit{library.previousVisitAt ? " · " + stories.filter(isNew).length : ""}
          </button>
          {onFocus && <button hidden={focusActive} className="story-icon" aria-label="Focus Brief" title="Focus Brief" onClick={(event) => onFocus(event.currentTarget)}>
            <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5" /></svg>
          </button>}
          <button className="story-icon" aria-label="Refresh" title="Refresh" onClick={() => refetch()} disabled={status === "loading"}><RefreshIcon className={status === "loading" ? "h-4 w-4 animate-spin" : "h-4 w-4"} /></button>
        </div>
        <CoveragePanel health={data?.health} stale={data?.stale || Boolean(error && data)} fetchedAt={data?.fetchedAt} phase={data?.phase} />
      </div>
      {prefs.contentMode === "builder" && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-950/30">Builder filter is on. <button className="underline" onClick={() => setPrefs((p) => ({ ...p, contentMode: "broad" }))}>Show broad AI news</button></p>}
      {pending && <div className="sticky top-2 z-10 mb-3 flex justify-center"><button className="action-button reader-primary shadow-md" onClick={() => { apply(); scroll.current?.scrollTo({ top: 0, behavior: "instant" }); }}>New coverage available · Update brief</button></div>}
      {status === "loading" && <div role="status" className="space-y-6 py-6"><p className="text-sm text-zinc-600 dark:text-zinc-400">Gathering reporting and original sources…</p>{[1, 2, 3].map((n) => <div key={n} className="space-y-3"><div className="skeleton h-5 w-4/5" /><div className="skeleton h-4 w-full" /><div className="skeleton h-4 w-2/3" /></div>)}</div>}
      {error && <p role="status" className="my-4 text-sm text-amber-800 dark:text-amber-300">Could not refresh all coverage. {data ? "Your cached brief remains available." : "Try again shortly, or open your Library."}</p>}
      {display.map((story, index) => {
        const members = story.members!;
        const first = members[0];
        const storyId = stableStoryId(first);
        const record = records.get(storyId);
        const progress = storyProgress(story, records, arrivalBoundary);
        const readAlready = progress.read;
        const additional = progress.additional;
        const isSaved = saved.has(storyId);
        const card = briefCard(story);
        const published = story.firstPublishedAt ?? first.timestamp;
        // The line under the excerpt: where the link leads, who wrote the
        // excerpt, and the counted evidence that used to wait behind Details.
        const signals = card ? [
          ...briefAttribution(card),
          ...(card.publishers > 1 ? [card.publishers + " publishers"] : []),
          ...(card.points ? [`${formatFeedCount(card.points.count)} ${card.points.platform === "reddit" ? (card.points.count === 1 ? "upvote" : "upvotes") : card.points.count === 1 ? "point" : "points"} on ${SOURCE_LABELS[card.points.platform]}`] : []),
          ...(card.comments ? [`${formatFeedCount(card.comments)} ${card.comments === 1 ? "comment" : "comments"}`] : []),
        ] : [];
        const plate = art[index];
        const lead = index === 0 && Boolean(plate);
        return <article key={story.id} data-item-key={story.id} data-lead={lead} tabIndex={-1} className="brief-story">
          {plate && <div className="story-art" aria-hidden="true">
            {/* Local AVIF renditions avoid an image service or any third-party request. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="" width={lead ? 484 : 224} height={lead ? 484 : 224}
              loading={lead ? "eager" : "lazy"} decoding="async" fetchPriority={lead ? "auto" : "low"}
              src={`/illustrations/${plate}${lead ? "" : "-small"}.avif`} />
          </div>}
          <div className="story-copy">
          <div className="story-byline flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
            <span className="edition-rank">{String(index + 1).padStart(2, "0")}</span>
            <span className="story-kind">{first.curation?.kind ?? "AI news"}</span><span aria-hidden>·</span>
            <StoryTime iso={published} />
            {isNew(story) && <span className="text-teal-700 dark:text-teal-300">New to you</span>}
            {additional && <span>Additional coverage</span>}
            {readAlready && <span>Read</span>}
          </div>
          <h2><a className="hover:text-teal-700 dark:hover:text-teal-300" href={story.primaryUrl ?? story.url} target="_blank" rel="noopener noreferrer" onClick={() => markRead(members)}>{story.title}</a></h2>
          {card?.excerpt && <p className="reader-excerpt mt-2 text-zinc-600 dark:text-zinc-300">{card.excerpt.text.slice(0, 450)}</p>}
          </div>
          <div className="story-foot flex items-start gap-2">
            <details data-story-details className="min-w-0 flex-1 text-xs text-zinc-600 dark:text-zinc-400">
              <summary className="brief-summary">
                <span className="min-w-0">{signals.join(" · ")}</span>
                <span className="brief-details-toggle">Details<span className="sr-only"> for {story.title}</span></span>
              </summary>
              <div className="story-details-body">
                <button className="story-action" onClick={() => read(members)}>Sources & discussion</button>
                <button className="story-action" onClick={() => markRead(members, !readAlready)}>{readAlready ? "Mark unread" : "Mark read"}</button>
                <button className="story-action" aria-pressed={Boolean(record?.followedAt)} onClick={() => toggleFollowStory(first)}>{record?.followedAt ? "Following" : "Follow story"}</button>
                <button className="story-action" onClick={() => members.forEach((item) => setDismissed(item, true))}>Dismiss</button>
              </div>
              <div className="space-y-2 pb-3">
                {!!story.platforms?.length && <p>Discussed on {story.platforms.map((platform) => SOURCE_LABELS[platform]).join(", ")}</p>}
                <ul className="list-inside list-disc space-y-1">{(story.reasons ?? ["Selected from recent AI reporting."]).map((reason) => <li key={reason}>{reason}</li>)}</ul>
                <p>Rules select these stories. Check the sources to verify claims.</p>
                {plate && <p>Signal editorial illustration · AI-generated</p>}
              </div>
            </details>
            <div className="flex shrink-0 items-center">
              <button className="story-icon" aria-label={isSaved ? "Remove from saved" : "Save story"} title={isSaved ? "Remove from saved" : "Save story"} aria-pressed={isSaved} onClick={() => toggleSaved(first)}><StarIcon className="h-4 w-4" filled={isSaved} /></button>
              <QueueButton variant="icon" id={`feed:${storyId}`} title={story.title} url={story.primaryUrl ?? story.url} source={first.sourceMeta ?? SOURCE_LABELS[first.source]} />
            </div>
          </div>
        </article>;
      })}
      {status !== "loading" && display.length === 0 && <div className="rounded-xl border border-dashed border-zinc-300 px-5 py-10 text-center dark:border-zinc-700">
        <h2 className="text-lg font-semibold">{catchupOnly ? "You’re caught up on this brief" : "No matching developments in this window"}</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{catchupOnly ? "This is the essential-story selection, not every post. Your Library keeps the wider collection." : "We won’t fill the list with unrelated posts. Try a longer window, another category, or the source deck."}</p>
      </div>}
      {status !== "loading" && <div className="py-6 text-center">
        <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">{display.length ? "End of this edition." : "Broader coverage remains available."}</p>
        <button className="action-button" onClick={() => { setWindowHours(windowHours === 24 ? 72 : 24); setCatchupOnly(false); }}>{windowHours === 24 ? "Expand to the last 72 hours" : "Return to the last 24 hours"}</button>
      </div>}
      {!!followed.length && <section className="mt-4 rounded-xl bg-zinc-100 p-5 dark:bg-zinc-900">
        <h2 className="text-lg font-semibold">Following</h2><p className="mb-3 mt-1 text-xs text-zinc-600 dark:text-zinc-400">Recent stories from your collected items, matching followed stories, companies, and topics.</p>
        {followed.map((r) => <button key={r.storyId} className="block w-full border-t border-zinc-200 py-3 text-left text-sm hover:underline dark:border-zinc-800" onClick={() => read([r.item])}>{r.item.title}</button>)}
      </section>}
      <aside className="mt-8 text-xs text-zinc-600 dark:text-zinc-400"><p className="mb-2 font-medium">Direct newsrooms · external links, not live integrations</p><div className="flex gap-4"><a href="https://www.anthropic.com/news" target="_blank" rel="noopener noreferrer" className="underline">Anthropic ↗</a><a href="https://blogs.microsoft.com/ai/" target="_blank" rel="noopener noreferrer" className="underline">Microsoft AI ↗</a></div></aside>
    </div>
  </main>;
}
