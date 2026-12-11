/** Shared reading rhythm for native feed items and attributed X discoveries. */
export function feedCardRowClassName(compact: boolean): string {
  return `card-enter group border-b border-black/[0.09] px-4 transition-colors last:border-b-0 hover:bg-black/[0.02] focus:outline-none focus:ring-1 focus:ring-inset focus:ring-teal-500/60 dark:border-white/[0.09] dark:hover:bg-white/[0.035] ${compact ? "pt-2 pb-0" : "pt-4 pb-1"}`;
}

export const FEED_CARD_TITLE_CLASS = "block wrap-anywhere text-[length:calc(var(--fs-title)+1px)] font-semibold leading-snug tracking-[-0.015em] text-zinc-900 transition-colors visited:text-zinc-600 group-hover:text-teal-700 dark:text-zinc-100 dark:visited:text-zinc-400 dark:group-hover:text-teal-300";

export function feedCardExcerptClassName(preview = true): string {
  return `mt-1 ${preview ? "line-clamp-2" : ""} text-[length:var(--fs-excerpt)] leading-relaxed text-zinc-600 dark:text-zinc-400`;
}

export function feedCardMetadataClassName(compact: boolean): string {
  return `flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[length:var(--fs-meta)] ${compact ? "mt-1" : "mt-2"}`;
}

export function formatFeedCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(n);
}
