import type Parser from "rss-parser";
import { decodeEntities } from "../fetch-helpers";
import { validateFeedUrl } from "../safe-fetch";

// Image URLs are metadata only. No page scraping, proxy requests or DNS
// lookups here. Missing or malformed metadata must never drop a feed item.
export function thumbnailUrl(value: unknown, article?: string): string | undefined {
  if (typeof value !== "string" || !value.trim() || value.length > 2048) return;
  try {
    // Techmeme uses legacy HTTP markup for its own HTTPS story previews.
    const src = value.trim().replace(/^http:(?=\/\/www\.techmeme\.com\/\d{6}\/i\d+\.jpg$)/i, "https:");
    if (/^[?#]/.test(src) || /[<>\r\n]/.test(src)) return;
    const url = validateFeedUrl(new URL(src, article).href);
    if (/\.(?:svg|ico|mp[34]|webm|pdf)$/i.test(url.pathname)
      || /\/(?:favicon|logo|blank|spacer|1x1|pixel|tracker|tracking)(?:[./]|$)/i.test(url.pathname)
      || /\/(?:emoji|avatars?|ads?|adverts?)\//i.test(url.pathname)
      || /(?:^|\.)(?:gravatar\.com|doubleclick\.net|google-analytics\.com)$/i.test(url.hostname)) return;
    for (const key of ["w", "width", "h", "height"]) {
      const size = url.searchParams.get(key);
      if (size && Number(size) < 64) return;
    }
    return url.href;
  } catch { return; }
}

type Media = { url?: string; medium?: string; type?: string; width?: string; height?: string };
interface MediaEntry { $?: Media }
export interface RssImageFields {
  mediaContent?: MediaEntry[];
  mediaThumbnail?: MediaEntry[];
  contentEncoded?: string;
}

function tiny({ width, height }: Media) {
  return [width, height].some((size) => size && /^\d+(?:px)?$/i.test(size) && parseInt(size, 10) < 64);
}

// Prefer the smallest full-size option near a card's 2× display width, or
// the largest smaller candidate when the feed supplies only thumbnails.
const targetWidth = 900;
function bestSize(candidates: (Media | undefined)[], article?: string) {
  let best: string | undefined;
  let bestWidth = 0;
  for (const media of candidates) {
    if (!media?.url || tiny(media) || (media.medium && media.medium !== "image")
      || (media.type && !media.type.startsWith("image/"))) continue;
    if (!media.medium && !media.type && !media.width && !/\.(?:jpe?g|png|webp|avif|gif)(?:[?#]|$)/i.test(media.url)) continue;
    const url = thumbnailUrl(media.url, article);
    if (!url) continue;
    const width = Number(media.width) || 480;
    if (!best || (bestWidth < targetWidth && width > bestWidth) || (width >= targetWidth && width < bestWidth)) {
      best = url;
      bestWidth = width;
    }
  }
  return best;
}

/** Read the first usable image from a bounded slice of the publisher's
 * HTML. Never render the markup or send its attributes to the browser. */
function embeddedImage(html: unknown, article?: string) {
  if (typeof html !== "string") return;
  for (const [tag] of html.slice(0, 65536).matchAll(/<img\s[^<>]{1,8192}>/gi)) {
    if (/\bwp-smiley\b|display:\s*none/i.test(tag)) continue;
    const attrs: Record<string, string> = {};
    for (const [, key, double, single, plain] of tag.matchAll(/\s(data-src|src|srcset|width|height)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      attrs[key.toLowerCase()] = decodeEntities(double ?? single ?? plain);
    }
    if (tiny(attrs)) continue;
    const sizes = (attrs.srcset ?? "").split(/,\s+/).map((entry) => {
      const size = /^(\S+)\s+(\d+)w$/.exec(entry.trim());
      return size ? { url: size[1], width: size[2] } : undefined;
    });
    const url = bestSize([...sizes, { ...attrs, url: attrs["data-src"], medium: "image" },
      { ...attrs, url: attrs.src, medium: "image" }], article);
    if (url) return url;
  }
}

export function rssThumbnail(item: Parser.Item & RssImageFields): string | undefined {
  // Prefer full media over small previews. Some feeds (e.g. the Guardian)
  // supply several sizes without a MIME type, smallest first.
  return bestSize([
    ...(item.mediaContent ?? []).map((m) => m.$),
    item.enclosure,
    ...(item.mediaThumbnail ?? []).map((m) => ({ ...m.$, medium: "image" })),
  ], item.link) ?? embeddedImage(item.content, item.link)
    ?? embeddedImage(item.contentEncoded, item.link) ?? embeddedImage(item.summary, item.link);
}
