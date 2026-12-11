import { NextRequest, NextResponse } from "next/server";
import { selectItems } from "@/lib/curation";
import { parseFeedRequest } from "@/lib/feed-request";
import { recallGood, rememberGood } from "@/lib/last-good";
import { trendingFloor } from "@/lib/recency";
import { applyRelevance } from "@/lib/relevance";
import { isSourceId, loadSource } from "@/lib/sources";
import { canonicalKey, sharedServerLoad } from "@/lib/server-cache";
import { feedCacheMs, hasStaleSources, healthDetail, sourceHealth, summarizeHealth } from "@/lib/source-health";
import type { FeedResponse } from "@/lib/types";

const CACHE_FRESH = "public, max-age=60, s-maxage=300, stale-while-revalidate=300";
const CACHE_STALE = "public, max-age=30, s-maxage=60";
export const runtime = "nodejs";

export async function GET(req: NextRequest, ctx: { params: Promise<{ source: string }> }) {
  const { source } = await ctx.params;
  if (!isSourceId(source)) return NextResponse.json({ error: "Unknown source" }, { status: 400 });
  let parsed: ReturnType<typeof parseFeedRequest>;
  try { parsed = parseFeedRequest(source, req.nextUrl.searchParams); }
  catch { return NextResponse.json({ error: "Invalid feed parameters. Custom RSS requires a public HTTPS URL." }, { status: 400 }); }
  // Legacy fresh=1 is a browser refresh, never an upstream bypass. Redirect also
  // collapses arbitrary cache-busting parameters onto the canonical CDN entry.
  if (req.nextUrl.searchParams.toString() !== parsed.canonicalQuery) {
    const target = req.nextUrl.clone();
    target.search = parsed.canonicalQuery;
    return NextResponse.redirect(target, { status: 308, headers: { "Cache-Control": "public, max-age=60" } });
  }
  const cacheKey = canonicalKey(`feed:${source}:${parsed.category}:${parsed.custom}`, parsed.params);
  const body = await sharedServerLoad<FeedResponse>(cacheKey, async () => {
    try {
      const raw = await loadSource(source, parsed.params);
      const health = sourceHealth(raw, source);
      let items = applyRelevance(source, raw, { custom: parsed.custom });
      // The reader applies this same topic rule. Trimming here keeps a pool that
      // topics share (Hacker News) from sending every AI story to each column.
      if (!parsed.custom) items = selectItems(items, { contentMode: "broad", mutedAuthors: [], mutedOutlets: [] }, parsed.category);
      if (parsed.category === "trending" && !parsed.custom) {
        const floor = trendingFloor(source, items);
        items = items.filter((item) => Date.parse(item.timestamp) > floor);
      }
      const checkedAt = health.details?.map((detail) => detail.checkedAt ?? "").sort().at(-1);
      const result: FeedResponse = { schemaVersion: 2, source, items, health, fetchedAt: checkedAt || new Date().toISOString(),
        ...(health.succeeded === 0 && health.details?.some((detail) => detail.status === "stale") ? { stale: true } : {}) };
      // A quiet listing is valid, but is not a useful backup during an outage.
      if (!result.stale && (source !== "reddit" || items.length)) rememberGood(cacheKey, result);
      return result;
    } catch {
      const cached = recallGood<FeedResponse>(cacheKey);
      if (cached) return {
        ...cached.value, stale: true,
        health: summarizeHealth((cached.value.health?.details ?? [{ id: source }]).map((detail) =>
          healthDetail(detail.id, "stale", "lastSuccessAt" in detail ? detail.lastSuccessAt : cached.value.fetchedAt))),
      };
      return { schemaVersion: 2, source, items: [], fetchedAt: new Date().toISOString(),
        health: summarizeHealth([healthDetail(source, "error")]), error: "Source temporarily unavailable. Try again later." };
    }
  }, feedCacheMs).catch((): FeedResponse => ({ schemaVersion: 2, source, items: [], fetchedAt: new Date().toISOString(),
    health: summarizeHealth([healthDetail(source, "error")]), error: "Feed service is busy. Try again later." }));
  return NextResponse.json(body, { headers: { "Cache-Control": body.stale || body.error || hasStaleSources(body.health) ? CACHE_STALE : CACHE_FRESH } });
}
