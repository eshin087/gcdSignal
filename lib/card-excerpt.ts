import type { FeedItem } from "./types";

/** Keep the source text for search and the full Sources view. Only omit
 * these boilerplate leads when choosing a short summary for a card. */
export function cardExcerpt(item: Pick<FeedItem, "source" | "excerpt">): string | undefined {
  const text = item.excerpt?.trim();
  if (!text) return;
  if (item.source === "rss" && /search author on:\s*[—–-]?\s*PubMed\s+Google Scholar/i.test(text)) return;
  if (item.source === "youtube") {
    if (/^(?:https?:\/\/|(?:this video is |today['’]s video is )?sponsored by\b|(?:thanks|thank you) to .{1,65} for sponsoring\b)/i.test(text)) return;
    if (/^(?:get started with|try|sign up|start your|check out)\b.{0,90}https?:\/\//i.test(text)) return;
  }
  return text;
}
