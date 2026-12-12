"use client";

import { useEffect, useRef } from "react";
import { clearHealth, reportHealth } from "@/lib/feed-health";
import { timeAgo } from "@/lib/fetch-helpers";
import { selectItems } from "@/lib/curation";
import { originLabel } from "@/lib/brief-card";
import { SOURCE_LABELS } from "@/lib/feeds";
import { usePrefs } from "@/lib/use-prefs";
import { useReading } from "./ReadingContext";
import { useBrief } from "@/lib/use-brief";
import { COLUMN_SHELL, columnViewport } from "./column-shell";
import ColumnHeader from "./ColumnHeader";
import { ChevronDownIcon, CommentIcon, TrophyIcon } from "./icons";
import { FEED_CARD_TITLE_CLASS, feedCardRowClassName, formatFeedCount } from "./feed-card-style";
import styles from "./FeedCard.module.css";
import SourceIcon from "./SourceIcon";
import QueueButton from "./QueueButton";

const MANUAL_COOLDOWN_MS = 30_000;

export default function TopTenColumn({
  refreshKey,
  dragHandleProps,
  headerAction,
}: {
  refreshKey: number;
  dragHandleProps?: React.HTMLAttributes<HTMLElement>;
  headerAction?: React.ReactNode;
}) {
  const { prefs } = usePrefs();
  const read = useReading();
  const section = useRef<HTMLElement>(null);
  const { data, status, error, refetch, pending, apply } = useBrief(
    refreshKey, 24, () => (columnViewport(section.current)?.scrollTop ?? 0) > 80
  );

  const cooldownRef = useRef(0);
  const manualRefresh = () => {
    if (Date.now() < cooldownRef.current || status === "loading") return;
    cooldownRef.current = Date.now() + MANUAL_COOLDOWN_MS;
    refetch();
  };

  const stories = (data?.top10 ?? []).flatMap((story) => {
    const members = selectItems(story.members ?? [{ ...story, source: story.sources[0] ?? "rss" }], prefs, "trending");
    if (!members.length) return [];
    return [{ ...story, title: members[0].title, url: members[0].externalUrl ?? members[0].url, members,
      sources: [...new Set(members.map((m) => m.source))],
      comments: members.reduce((sum, m) => sum + (m.comments ?? 0), 0),
    }];
  });
  const dateLabel = new Date().toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  const health = status === "ok" ? (data?.stale ? "stale" : "ok") : status;
  const count = stories.length;
  useEffect(() => {
    reportHealth("top10", { status: health, count, fetchedAt: data?.fetchedAt });
  }, [health, count, data?.fetchedAt]);
  useEffect(() => () => clearHealth("top10"), []);

  return (
    <section ref={section} className={COLUMN_SHELL}>
      <ColumnHeader icon={<TrophyIcon className="h-4 w-4 text-amber-500" />} label="Daily Top 10" health={health}
        title={`Daily Top 10 · ${dateLabel}`} count={status === "ok" ? count : undefined} countTitle={`${count} stories`}
        onRefresh={manualRefresh} refreshing={status === "loading"} extraAction={headerAction} dragHandleProps={dragHandleProps} />

      {status === "ok" && data?.stale && (
        <div className="shrink-0 border-b border-amber-500/20 bg-amber-500/[0.07] px-3 py-1.5 text-[10px] leading-tight text-amber-700 dark:border-amber-400/15 dark:text-amber-300/90">
          Cached results — updated {timeAgo(data.fetchedAt)}
        </div>
      )}

      <div className="feed-scroll">
        {pending && <div className="pointer-events-none sticky top-16 z-10 flex justify-center">
          <button className="pointer-events-auto action-button reader-primary shadow-md" onClick={() => {
            apply();
            columnViewport(section.current)?.scrollTo({ top: 0, behavior: "instant" });
          }}>Show updated stories</button>
        </div>}
        {status === "loading" && (
          <div className="space-y-4 p-3" aria-label="Loading">
            <p className="text-[length:var(--fs-ui-sm)] text-zinc-500 dark:text-zinc-400">Clustering stories across sources…</p>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex gap-2.5">
                <div className="skeleton h-4 w-5 shrink-0" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="skeleton h-3 w-full" />
                  <div className="skeleton h-2.5 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        )}

        {status === "error" && (
          <div className="mx-3 my-4 rounded-lg border border-red-500/20 bg-red-500/[0.05] p-3 text-xs leading-relaxed text-red-700 dark:border-red-400/20 dark:text-red-300/90">
            <p className="mb-1 font-medium">Couldn&apos;t build today&apos;s Top 10.</p>
            <p className="break-all text-[11px] opacity-70">{error}</p>
            <button
              onClick={() => refetch()}
              className="mt-2 rounded-md border border-black/10 px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:border-teal-600/50 hover:text-teal-700 dark:border-white/15 dark:text-zinc-300 dark:hover:border-teal-400/50 dark:hover:text-teal-300"
            >
              Retry
            </button>
          </div>
        )}

        {status === "ok" && stories.length === 0 && (
          <p className="px-4 py-10 text-center text-xs text-zinc-500">
            Not enough cross-source signal yet — check back soon.
          </p>
        )}

        {status === "ok" &&
          stories.map((story, i) => (
            <article
              key={story.id}
              tabIndex={-1}
              className={feedCardRowClassName(prefs.density === "compact")}
            >
              <div className="flex items-start gap-2.5">
                <span className="font-mono text-[length:var(--fs-title)] font-semibold text-[var(--accent)]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <a href={story.url} target="_blank" rel="noopener noreferrer" className={FEED_CARD_TITLE_CLASS}>
                  {story.title}
                </a>
              </div>
              <div className={`${styles.meta} mt-1`}>
                <span className={styles.publisher}>
                  <span>{originLabel(story.members[0])}</span>
                </span>
                <span className={styles.stat} title={story.sources.map(source => SOURCE_LABELS[source]).join(", ")}>
                  {story.sources.map(source => <SourceIcon key={source} source={source} className="size-3" />)}
                </span>
                <time dateTime={story.timestamp} title={new Date(story.timestamp).toLocaleString()}>{timeAgo(story.timestamp)}</time>
              </div>
              <div className={styles.actions}>
                <button className={styles.source} aria-haspopup="dialog" onClick={() => read(story.members)}>
                  Sources <ChevronDownIcon />
                </button>
                {story.comments > 0 && (
                  <a href={story.discussUrl ?? story.url} target="_blank" rel="noopener noreferrer" className={styles.discussion}
                    title="Open discussion" aria-label={`${story.comments} total comments across sources`}>
                    <CommentIcon className="size-3.5" />{formatFeedCount(story.comments)}
                  </a>
                )}
                <div className={styles.tools}>
                  <QueueButton variant="icon" id={`feed:${story.id}`} title={story.title} url={story.primaryUrl ?? story.url} source="Daily Top 10" />
                </div>
              </div>
            </article>
          ))}

        {status === "ok" && stories.length > 0 && (
          <p className="px-3 py-3 text-center text-[10px] leading-relaxed text-zinc-400 dark:text-zinc-600">
            Ranked by independent publishers / platforms, normalized engagement and freshness. Builder mode may show fewer than ten stories.
          </p>
        )}
      </div>
    </section>
  );
}
