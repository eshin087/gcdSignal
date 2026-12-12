"use client";

import { useState } from "react";
import { cardExcerpt } from "@/lib/card-excerpt";
import { timeAgo } from "@/lib/fetch-helpers";
import { SOURCE_LABELS } from "@/lib/feeds";
import { usePrefs } from "@/lib/use-prefs";
import { seenKey } from "@/lib/use-seen";
import { toggleSaved, useSavedKeys } from "@/lib/use-saved";
import type { FeedItem, SourceId } from "@/lib/types";
import { CheckIcon, ChevronDownIcon, ClockIcon, CommentIcon, StarIcon } from "./icons";
import SourceIcon from "./SourceIcon";
import { useReading } from "./ReadingContext";
import { markRead } from "@/lib/use-library";
import { FEED_CARD_TITLE_CLASS, feedCardExcerptClassName, feedCardRowClassName, formatFeedCount } from "./feed-card-style";
import styles from "./FeedCard.module.css";
import QueueButton from "./QueueButton";

const SCORE: Record<SourceId, [string, string]> = {
  reddit: ["▲", "points"],
  hackernews: ["▲", "points"],
  bluesky: ["♥", "likes and reposts"],
  fourchan: ["▲", "replies"],
  rss: ["▲", "points"],
  youtube: ["▶", "views"],
  github: ["★", "stars"],
  papers: ["▲", "upvotes"],
};

function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}

const safeHref = (href: string | undefined) => {
  try { const url = new URL(href ?? ""); return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : undefined; }
  catch { return undefined; }
};

function Thumb({ src, compact, video }: { src: string; compact: boolean; video: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={compact ? 48 : video ? 96 : 84}
      height={compact ? 36 : video ? 54 : 63}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`float-right mb-1 ml-3 rounded-md object-cover ${
        compact ? "h-9 w-12" : video ? "h-[54px] w-24" : "h-[63px] w-[84px]"
      }`}
    />
  );
}

export default function FeedCard({
  item,
  showSource = false,
  related,
  preview = true,
}: {
  item: FeedItem;
  /** Show the feed in mixed-source drawers. */
  showSource?: boolean;
  related?: FeedItem[];
  preview?: boolean;
}) {
  const savedKeys = useSavedKeys();
  const read = useReading();
  const { prefs } = usePrefs();
  const compact = prefs.density === "compact";
  const excerpt = preview ? cardExcerpt(item) : item.excerpt;
  const itemKey = seenKey(item);
  const saved = savedKeys.has(itemKey);
  const [copied, setCopied] = useState(false);

  const titleHref = safeHref(item.externalUrl) ?? safeHref(item.url);
  const discussHref = safeHref(item.url);
  const distinctDiscussHref = discussHref && titleHref && discussHref !== titleHref ? discussHref : undefined;
  const ago = timeAgo(item.timestamp);
  const thumb = item.thumbnail?.startsWith("https://") ? safeHref(item.thumbnail) : undefined;
  const image = thumb && <Thumb key={thumb} src={thumb} compact={compact} video={item.source === "youtube"} />;
  const openOriginal = () => markRead(related ?? [item]);
  const source = SOURCE_LABELS[item.source];
  const publisher = distinctDiscussHref && titleHref
    ? new URL(titleHref).hostname.replace(/^www\./, "")
    : item.source === "github" && item.sourceMeta ? `${source} · ${item.sourceMeta}` : item.sourceMeta || source;
  const via = item.source === "rss" && distinctDiscussHref ? item.sourceMeta || source : undefined;
  const [scoreGlyph, scoreLabel] = SCORE[item.source];

  const shareHref = titleHref ?? discussHref;
  const copyLink = async () => {
    if (!shareHref) return;
    try {
      await navigator.clipboard.writeText(shareHref);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable (permissions/insecure context): ignore.
    }
  };

  const commentLabel = typeof item.comments === "number"
    ? `${item.comments} ${item.comments === 1 ? "comment" : "comments"} on ${source}`
    : undefined;
  const discussion = typeof item.comments === "number" ? (
    <><CommentIcon className="size-3.5" />{formatFeedCount(item.comments)}</>
  ) : !via && distinctDiscussHref ? <><CommentIcon className="size-3.5" />Discuss</> : null;
  const saveLabel = saved ? "Remove from saved" : "Save for later";
  return (
    <article
      data-item-key={itemKey}
      data-related-keys={related?.length ? JSON.stringify(related.map(seenKey)) : undefined}
      tabIndex={-1}
      className={feedCardRowClassName(compact)}
    >
      <div className="flow-root">
        {titleHref ? (
          <a
            href={titleHref}
            onClick={openOriginal}
            target="_blank"
            rel="noopener noreferrer"
            className={FEED_CARD_TITLE_CLASS}
          >
            {image}{item.title}
          </a>
        ) : (
          <span className="block text-[length:var(--fs-title)] font-medium leading-snug">
            {image}{item.title}
          </span>
        )}

        {excerpt && (!compact || !preview) && (
          <p className={feedCardExcerptClassName(preview)}>
            {excerpt}
          </p>
        )}
      </div>

      <div className={`${styles.meta} ${compact ? "mt-0.5" : "mt-1.5"}`}>
        {showSource && <span className="shrink-0" title={source}><SourceIcon source={item.source} className="size-3.5" /><span className="sr-only">{source}</span></span>}
        {titleHref ? (
          <a className={styles.publisher} href={titleHref} target="_blank" rel="noopener noreferrer" onClick={openOriginal} title={publisher}>
            <span>{publisher}</span>
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M3 13 13 3M4 3h9v9" />
            </svg>
          </a>
        ) : <span className={styles.publisher}><span>{publisher}</span></span>}
        {via && <a className={styles.via} href={distinctDiscussHref} target="_blank" rel="noopener noreferrer" title={`Via ${via}`}>via {via}</a>}
        {typeof item.score === "number" && !(item.source === "fourchan" && item.score === item.comments) && (
          <span className={styles.stat} title={`${item.score} ${scoreLabel}`}>
            <span aria-hidden>{scoreGlyph}</span>{formatFeedCount(item.score)}<span className="sr-only"> {scoreLabel}</span>
          </span>
        )}
        {typeof item.durationSec === "number" && item.durationSec > 0 && (
          <span className={styles.stat} title="Video length"><ClockIcon />{formatDuration(item.durationSec)}</span>
        )}
        {typeof item.readMinutes === "number" && (
          <span className={styles.stat}><ClockIcon />{item.readMinutes} min read</span>
        )}
        {ago && <time dateTime={item.timestamp} title={new Date(item.timestamp).toLocaleString()}>{ago}</time>}
      </div>

      <div className={styles.actions}>
        {preview && (
          <button onClick={() => read(related ?? [item])} className={styles.source} aria-label={`Sources and discussion for ${item.title}`} aria-haspopup="dialog">
            Sources <ChevronDownIcon />
          </button>
        )}
        {discussion && (discussHref ? (
          <a href={discussHref} target="_blank" rel="noopener noreferrer" className={styles.discussion}
            aria-label={commentLabel ?? `Open discussion on ${source}`} title={commentLabel ?? "Open discussion"}>
            {discussion}
          </a>
        ) : <span className={styles.discussion}>{discussion}<span className="sr-only"> comments</span></span>)}
        <div className={styles.tools}>
          {shareHref && (
            <button onClick={copyLink} aria-label={copied ? "Link copied" : "Copy link"} title={copied ? "Link copied" : "Copy link"} className="story-icon">
              {copied ? <CheckIcon className="size-4 text-[var(--accent)]" /> : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07L11.75 5.2M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.72-1.73" />
                </svg>
              )}
            </button>
          )}
          <button onClick={() => toggleSaved(item)} aria-label={saveLabel} title={saveLabel} aria-pressed={saved} className="story-icon"><StarIcon className="h-4 w-4" filled={saved} /></button>
          {shareHref && <QueueButton variant="icon" id={`feed:${itemKey}`} title={item.title} url={shareHref} source={item.sourceMeta ?? source} />}
        </div>
      </div>
    </article>
  );
}
