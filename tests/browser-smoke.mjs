// Optional real-browser regression against a local build only; all APIs/X are mocked.
// APP_URL=http://127.0.0.1:3001 PLAYWRIGHT_PATH=<existing install> node tests/browser-smoke.mjs
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const appUrl = process.env.APP_URL || "http://127.0.0.1:3001";
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(appUrl).hostname), "tests only run against a local server");
const browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || "chrome" });
const errors = [];
const requests = [];
const external = [];
let generation = 0;
const hidden = ["top10", "github", "papers", "fourchan", "bluesky"];
const now = () => new Date().toISOString();
const health = (all = false) => ({ total: all ? 4 : 2, succeeded: all ? 3 : 2, failed: all ? 1 : 0, degraded: all, details: [
  { id: "Primary newsroom", status: "ok", checkedAt: now(), lastSuccessAt: now() },
  ...(all ? [{ id: "YouTube", status: "error", checkedAt: now(), message: "QA upstream unavailable" }] : []),
] });
function storyItem(source, i, category = "trending", gen = generation) {
  const topic = category === "research" ? "AI research evaluation" : category === "security" ? "AI safety regulation" : "AI compute contract";
  return {
    id: `${source}-${gen}-${i}`, source,
    title: `${topic}: QA budget-${gen}-${i} independent reporting`,
    url: `https://${source}.example/news/${gen}/${i}`,
    timestamp: new Date(Date.now() - i * 1800000).toISOString(),
    author: "qa-author", sourceMeta: `QA ${source}`,
    excerpt: `Independent reporting about an AI company's ${category === "research" ? "research study and evaluation" : category === "security" ? "safety regulation and privacy" : "compute contract and investment"}. This attributed excerpt is deliberately not a developer tutorial.`,
    curation: { kind: category === "research" ? "Research" : category === "security" ? "Security" : "News", topics: [category === "trending" ? "industry" : category], reasons: ["Recent reporting"], builder: false, substantive: true },
  };
}
function briefFixture(url) {
  const all = url.searchParams.get("phase") === "all";
  const category = url.searchParams.get("category") || "trending";
  return {
    schemaVersion: 2, phase: all ? "all" : "primary", windowHours: Number(url.searchParams.get("window")), fetchedAt: now(), health: health(all),
    top10: Array.from({ length: 10 }, (_, i) => {
      const item = storyItem("rss", i, category);
      if (i === 0) item.thumbnail = "https://media.example/news.jpg";
      if (i === 1) item.thumbnail = "https://media.example/blocked.jpg";
      const discussion = { ...item, id: "hn-" + item.id, source: "hackernews", url: `https://news.ycombinator.com/item?id=${generation}000${i}`, externalUrl: item.url };
      return { id: `qa-story-${generation}-${i}`, title: item.title, url: item.url, sources: all ? ["rss", "hackernews"] : ["rss"], timestamp: item.timestamp, firstPublishedAt: item.timestamp, members: all ? [item, discussion] : [item], publishers: ["rss.example"], platforms: all ? ["hackernews"] : [], reasons: ["Recent substantive reporting", "One reporting publisher; social links are additional circulation"] };
    }),
  };
}
async function setup(prefs) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", colorScheme: "light" });
  if (prefs) await context.addInitScript((value) => {
    if (!sessionStorage.getItem("qa-seeded")) { localStorage.setItem("gcdsignal:prefs", JSON.stringify(value)); sessionStorage.setItem("qa-seeded", "1"); }
  }, prefs);
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.href === "https://media.example/news.jpg") return route.fulfill({
      contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="orange"/></svg>',
    });
    if (url.origin !== new URL(appUrl).origin) { external.push(url.href); return route.abort(); }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    requests.push(url.href);
    if (url.pathname === "/api/brief") return route.fulfill({ json: briefFixture(url) });
    if (url.pathname === "/api/feeds/x-discovery") return route.fulfill({ json: {
      schemaVersion: 1, fetchedAt: now(), health: health(), items: [{
        id: "1234567890", url: "https://x.com/QaResearch/status/1234567890", author: "QaResearch", title: "AI model release from public coverage", sharedAt: now(), rank: 500,
        excerpt: "Public source context about this AI model announcement. This intentionally long attributed excerpt checks the same two-line preview and compact-density behavior as the other news columns.",
        reasons: ["Shared on Hacker News"], mentions: [{ source: "hackernews", sourceUrl: "https://news.ycombinator.com/item?id=101", sourceTitle: "AI model release from public coverage", sharedAt: now(), points: 80, comments: 12 }],
      }],
    } });
    const source = url.pathname.split("/").at(-1);
    if (source === "bluesky") return route.fulfill({ json: { schemaVersion: 2, source, items: [], error: "QA upstream unavailable", fetchedAt: now(), health: { total: 1, failed: 1, succeeded: 0, degraded: true } } });
    return route.fulfill({ json: { schemaVersion: 2, source, fetchedAt: now(), health: health(), items: Array.from({ length: 35 }, (_, i) => storyItem(source, i, url.searchParams.get("category") || "trending")) } });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => errors.push(error.message));
  return { context, page };
}
async function settings(page, open) {
  const dialog = page.getByRole("dialog", { name: "Settings", exact: true });
  if (open) {
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await dialog.waitFor();
  } else {
    await dialog.getByRole("button", { name: "Done", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
  }
  return dialog;
}
async function touchTarget(locator, label) {
  await locator.scrollIntoViewIfNeeded();
  const bounds = await locator.boundingBox();
  assert.ok(bounds && bounds.width >= 44 && bounds.height >= 44, `${label} has a 44px touch target`);
}
async function assertNoPageOverflow(page, width, label) {
  const layout = await page.evaluate(() => {
    const currentX = window.scrollX;
    return {
      innerWidth,
      bodyWidth: document.body.scrollWidth,
      availableWidth: document.body.clientWidth,
      currentX,
      rootWidth: document.documentElement.scrollWidth,
    };
  });
  assert.ok(layout.bodyWidth <= layout.availableWidth, `${label}: content fits inside the scrollbar gutter at ${width}: ${JSON.stringify(layout)}`);
  assert.ok(layout.rootWidth <= layout.innerWidth, `${label}: document fits at ${width}: ${JSON.stringify(layout)}`);
  assert.equal(layout.currentX, 0, `${label}: column controls did not shift the document sideways at ${width}: ${JSON.stringify(layout)}`);
}
async function selectSource(page, name) {
  const sources = page.getByRole("group", { name: "Deck sources" });
  await sources.getByRole("button", { name, exact: true }).click();
  await sources.getByRole("button", { name, pressed: true, exact: true }).waitFor();
}

async function assertDeckViewport(page) {
  const layout = await page.evaluate(() => ({
    height: innerHeight, content: document.documentElement.scrollHeight, x: scrollX, y: scrollY,
  }));
  assert.ok(layout.content <= layout.height && layout.y === 0 && layout.x === 0,
    `the Deck fits the viewport with no page scrolling: ${JSON.stringify(layout)}`);
}

async function assertDeckFlow(page, width) {
  const expected = width >= 1100 ? 3 : width >= 744 ? 2 : 1;
  await page.waitForFunction((count) => [...document.querySelectorAll(".deck-scroll [data-feed-id]")]
    .filter((element) => element.getClientRects().length).length === count, expected);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await assertNoPageOverflow(page, width, "Deck");
  await assertDeckViewport(page);
  const columns = await page.locator(".deck-scroll [data-feed-id]:visible").evaluateAll((elements) =>
    elements.map((element) => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      return { left, right, top, bottom, id: element.dataset.feedId, overflow: getComputedStyle(element).overflowY,
        extraWidth: element.scrollWidth - element.clientWidth, extraHeight: element.scrollHeight - element.clientHeight };
    }).sort((a, b) => a.left - b.left));
  for (const [index, column] of columns.entries()) {
    assert.ok(column.left >= (columns[index - 1]?.right ?? 0) - 1 && column.right <= width + 1,
      `Deck columns fit side by side at ${width}: ${JSON.stringify(columns)}`);
    assert.ok(column.top >= 0 && column.bottom <= page.viewportSize().height + 1 && column.bottom > column.top,
      `visible Deck column fits vertically at ${width}: ${JSON.stringify(column)}`);
    assert.ok(column.extraWidth <= 1, `${column.id} has no horizontal overflow at ${width}`);
    assert.equal(column.overflow, "auto", `${column.id} only scrolls if its content overflows`);
  }
  const scrollers = await page.locator('.deck-scroll, .deck-scroll *, [aria-label="Deck sources"], [aria-label="Deck sources"] *')
    .evaluateAll((elements) => elements.filter((element) => {
      if (!element.getClientRects().length) return false;
      const style = getComputedStyle(element);
      return style.overflowX === "scroll" || style.overflowY === "scroll"
        || (style.overflowX === "auto" && element.scrollWidth > element.clientWidth + 1)
        || (!element.hasAttribute("data-feed-id") && style.overflowY === "auto" && element.scrollHeight > element.clientHeight + 1);
    }).map((element) => element.outerHTML.slice(0, 120)));
  assert.deepEqual(scrollers, [], `only feed columns can scroll at ${width}`);
  return columns;
}

// Use real wheel input without clicking or focusing the target column.
async function wheelFeed(page, id, delta, expectMovement = true) {
  const feed = page.locator(`[data-feed-id="${id}"]`);
  const bounds = await feed.boundingBox();
  const header = feed.locator(".col-header");
  const headerY = (await header.boundingBox()).y;
  const positions = () => page.locator(".deck-scroll [data-feed-id]:visible").evaluateAll((columns) =>
    Object.fromEntries(columns.map((element) => [element.dataset.feedId, element.scrollTop])));
  const before = await positions();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height * 0.7);
  await page.mouse.wheel(0, delta);
  if (expectMovement) {
    await page.waitForFunction(({ id, start, delta }) => {
      const column = document.querySelector(`[data-feed-id="${id}"]`);
      const limit = column.scrollHeight - column.clientHeight;
      if (Math.abs(delta) >= limit) return Math.abs(column.scrollTop - (delta > 0 ? limit : 0)) <= 1;
      return (column.scrollTop - start) * delta > 0;
    }, { id, start: before[id], delta });
  }
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const after = await positions();
  for (const key of Object.keys(before)) {
    if (key !== id || !expectMovement) assert.equal(after[key], before[key], `wheel on ${id} leaves ${key} in place`);
  }
  assert.ok(Math.abs((await header.boundingBox()).y - headerY) <= 1, `${id} header stays pinned while reading`);
  await assertDeckViewport(page);
  return after[id];
}
async function openStoryDetails(article) {
  const details = article.locator("details[data-story-details]");
  if (await details.getAttribute("open") === null) await details.locator("summary").click();
  await details.locator(".story-details-body").waitFor({ state: "visible" });
  return details;
}
async function assertColumnHeadersAtZoomReflow(page, percent) {
  // Desktop browser zoom reduces the CSS layout viewport. Playwright does not
  // expose Chrome's browser-level zoom control, so reproduce the exact reflow
  // pressure from a 1440 × 900 display while XL text is selected.
  const scale = percent / 100;
  const viewport = { width: Math.round(1440 / scale), height: Math.round(900 / scale) };
  await page.setViewportSize(viewport);
  assert.deepEqual(await page.evaluate(() => ({ width: innerWidth, height: innerHeight })), viewport, `${percent}% zoom-equivalent layout viewport is applied`);
  const columns = await assertDeckFlow(page, viewport.width);
  const layouts = await page.locator(".col-header").evaluateAll((headers) => {
    const rect = (element) => {
      const bounds = element.getBoundingClientRect();
      return { left: bounds.left, right: bounds.right, top: bounds.top, width: bounds.width, height: bounds.height };
    };
    return headers.flatMap((header) => {
      if (!header.getClientRects().length) return [];
      const icon = header.querySelector("[data-column-icon]");
      const heading = header.querySelector("h2");
      const controls = header.querySelector(":scope > span:last-child");
      if (!icon || !heading || !controls) return [];
      return [{ label: heading.getAttribute("title") || heading.textContent.trim(), header: rect(header), icon: rect(icon), heading: rect(heading), controls: rect(controls) }];
    });
  });
  assert.equal(layouts.length, columns.length, `${percent}% zoom checks every visible column header`);
  const tolerance = 2;
  for (const layout of layouts) {
    assert.ok(layout.icon.right <= layout.heading.left + tolerance, `${percent}% ${layout.label}: icon does not overlap heading`);
    assert.ok(layout.heading.right <= layout.controls.left + tolerance, `${percent}% ${layout.label}: heading does not overlap controls`);
    assert.ok(layout.heading.width > 0 && layout.controls.right <= layout.header.right + tolerance, `${percent}% ${layout.label}: heading and controls remain inside the header`);
    const iconCenter = layout.icon.top + layout.icon.height / 2;
    const headingCenter = layout.heading.top + layout.heading.height / 2;
    const controlCenter = layout.controls.top + layout.controls.height / 2;
    assert.ok(Math.abs(iconCenter - headingCenter) <= tolerance && Math.abs(headingCenter - controlCenter) <= tolerance, `${percent}% ${layout.label}: icon, text and controls stay vertically aligned`);
  }
  for (const [slot, offsets] of Object.entries({
    icon: layouts.map((layout) => layout.icon.left - layout.header.left),
    heading: layouts.map((layout) => layout.heading.left - layout.header.left),
  })) {
    assert.ok(Math.max(...offsets) - Math.min(...offsets) <= tolerance, `${percent}% ${slot} slots align across column headers`);
  }
}
// Clicking a view link navigates client-side; wait until it is the current page so a reload or count right after sees the new view.
async function mainNav(page, name) {
  const link = page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name, exact: true });
  await link.click();
  await link.and(page.locator('[aria-current="page"]')).waitFor();
}
async function dbRecords(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open("gcdsignal:library", 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => { const request = open.result.transaction("records").objectStore("records").getAll(); request.onsuccess = () => { resolve(request.result); open.result.close(); }; request.onerror = () => reject(request.error); };
  }));
}
async function matchingXColumn(page, { compact = false, label = "default" } = {}) {
  const rss = page.locator('[data-feed-id="rss"]');
  const x = page.getByRole("region", { name: "AI on X column", exact: true });
  const rssCard = rss.locator("article").first();
  const xCard = x.locator("article").first();
  await rssCard.waitFor();
  await xCard.waitFor();
  // Compare actual computed styles, not class names that can drift independently.
  const styles = (locator, properties) => locator.evaluate((element, keys) => {
    const style = getComputedStyle(element);
    return Object.fromEntries(keys.map((key) => [key, style.getPropertyValue(key)]));
  }, properties);
  const rssShell = rss.locator("section").first();
  assert.deepEqual(await styles(x, ["background-color", "border-radius", "box-shadow"]), await styles(rssShell, ["background-color", "border-radius", "box-shadow"]), `${label}: X shares the standard column surface`);
  const xHeader = x.locator(".col-header");
  const rssHeader = rss.locator(".col-header");
  assert.deepEqual(await styles(xHeader, ["height", "padding-left", "padding-right", "border-bottom-color"]), await styles(rssHeader, ["height", "padding-left", "padding-right", "border-bottom-color"]), `${label}: column headers align`);
  assert.equal((await xHeader.boundingBox()).height, 56, `${label}: X has the standard 56px header`);
  assert.deepEqual(await styles(xHeader.locator("h2"), ["font-family", "font-size", "font-weight", "line-height", "text-transform", "color"]), await styles(rssHeader.locator("h2"), ["font-family", "font-size", "font-weight", "line-height", "text-transform", "color"]), `${label}: column heading typography matches`);
  await xHeader.locator('.led[aria-label="Status: ok"]').waitFor();
  assert.equal(await xHeader.locator(".rounded-full").count(), 1, `${label}: X has a standard count badge`);
  assert.equal(await xHeader.getByRole("button", { name: "Refresh AI on X", exact: true }).locator("svg").count(), 1, `${label}: refresh is an icon in the header`);

  assert.deepEqual(await styles(xCard, ["padding-top", "padding-bottom", "padding-left", "padding-right", "border-radius", "border-bottom-color"]), await styles(rssCard, ["padding-top", "padding-bottom", "padding-left", "padding-right", "border-radius", "border-bottom-color"]), `${label}: feed row spacing and separators match`);
  const xTitle = xCard.getByRole("heading").locator("a");
  const rssTitle = rssCard.locator("a").first();
  const titleStyle = await styles(xTitle, ["font-size", "font-weight", "line-height", "letter-spacing", "color"]);
  assert.deepEqual(titleStyle, await styles(rssTitle, ["font-size", "font-weight", "line-height", "letter-spacing", "color"]), `${label}: X uses the same headline scale and weight`);
  const excerpts = xCard.locator("p.line-clamp-2");
  assert.equal(await excerpts.count(), compact ? 0 : 1, `${label}: X respects the shared density setting`);
  if (!compact) assert.deepEqual(await styles(excerpts, ["font-size", "line-height", "-webkit-line-clamp", "color"]), await styles(rssCard.locator("p.line-clamp-2"), ["font-size", "line-height", "-webkit-line-clamp", "color"]), `${label}: excerpts share the two-line preview style`);
  await page.locator('[data-feed-id="x-discovery"]').evaluate((column) => { column.scrollTop = 0; });
  const titleBounds = await xTitle.boundingBox();
  const headerBounds = await xHeader.boundingBox();
  assert.ok(titleBounds.y >= headerBounds.y + headerBounds.height && titleBounds.y - headerBounds.y < 200, `${label}: headlines are not pushed down by introductory controls`);
  return { fontSize: Number.parseFloat(titleStyle["font-size"]), padding: Number.parseFloat((await styles(xCard, ["padding-top"]))["padding-top"]), color: titleStyle.color };
}
try {
  const { context, page } = await setup();
  await page.goto(appUrl);
  await page.getByRole("heading", { name: "Today in AI", exact: true }).waitFor();
  await page.locator("main article").nth(9).waitFor();
  assert.equal(await page.locator('[data-feed-id="x-discovery"]').count(), 0, "Brief has no X rail");
  assert.equal(await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link").count(), 3, "main navigation contains only Brief, Deck and Library links");
  assert.ok(!requests.some((request) => new URL(request).pathname === "/api/feeds/x-discovery"), "Brief loads no X discovery feed");
  assert.equal(await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Brief", exact: true }).getAttribute("aria-current"), "page");
  assert.equal(await page.locator("main article").count(), 10, "all ten non-builder news stories remain visible by default");
  const lead = page.locator('main article[data-lead="true"] img.story-media');
  await lead.evaluate((image) => image.decode());
  assert.equal(await lead.getAttribute("src"), "https://media.example/news.jpg");
  assert.equal(await lead.getAttribute("referrerpolicy"), "no-referrer");
  const cover = page.locator("main .brief-story").first();
  assert.equal(await cover.locator(".story-art").getAttribute("href"), await cover.locator("h2 a").getAttribute("href"), "image opens the original in one click");
  await page.locator("main .brief-story").nth(1).locator(".story-art svg").waitFor();
  await page.locator("main .brief-story").nth(2).locator(".story-art svg").waitFor();
  assert.equal(await page.locator("html").evaluate(el => el.classList.contains("dark")), true, "Folio defaults to dark even with a light OS preference");
  const theme = page.locator(".masthead").getByRole("button", { name: "Switch to light mode" });
  await theme.click();
  assert.equal(await page.evaluate(() => localStorage.getItem("gcdsignal:theme")), "light");
  await page.waitForFunction(() => ["#fff", "#ffffff"].includes(document.querySelector('meta[name="theme-color"]')?.content));
  await page.locator(".masthead").getByRole("button", { name: "Switch to dark mode" }).click();
  await page.waitForFunction(() => ["#000", "#000000"].includes(document.querySelector('meta[name="theme-color"]')?.content));
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(0, 0, 0)", "the dark page background is black");
  await page.getByText("Partial coverage", { exact: true }).waitFor();
  await page.locator(".coverage-panel summary").click();
  await page.getByText("QA upstream unavailable", { exact: true }).waitFor();
  await page.locator(".coverage-panel summary").click();
  assert.ok(requests.some((request) => request.includes("phase=primary") && request.includes("window=24")));
  assert.ok(requests.some((request) => request.includes("phase=all") && request.includes("window=24")));
  assert.equal(external.filter((url) => /(?:twitter|x)\.com/.test(url)).length, 0);
  const homeFocus = page.getByRole("button", { name: "Focus Brief", exact: true });
  await homeFocus.click();
  const homeExitFocus = page.getByRole("button", { name: "Exit focus", exact: true });
  await homeExitFocus.waitFor();
  await page.locator(".reader-header").waitFor({ state: "hidden" });
  await page.locator("footer").waitFor({ state: "hidden" });
  assert.equal(await homeExitFocus.count(), 1, "home focus exposes one clear exit control");
  assert.equal(await homeExitFocus.evaluate((element) => element === document.activeElement), true, "entering home focus moves keyboard focus to Exit focus");
  await page.setViewportSize({ width: 768, height: 844 });
  await page.keyboard.press("Escape");
  await homeFocus.waitFor();
  await page.locator(".reader-header").waitFor({ state: "visible" });
  await page.locator("footer").waitFor({ state: "visible" });
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Focus Brief");
  assert.equal(await homeFocus.evaluate((element) => element === document.activeElement), true, "Escape restores focus to the Brief entry control after a resize");
  for (const width of [320, 360, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const trigger = page.getByRole("button", { name: "Settings", exact: true });
    await touchTarget(trigger, `Settings at ${width}`);
    const bounds = await trigger.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width, `Settings fits at ${width}`);
    const logo = await page.getByRole("link", { name: "Signal home", exact: true }).boundingBox();
    assert.ok(Math.abs(bounds.y - logo.y) < 2, `Settings stays in the first row at ${width}`);
    assert.equal(await trigger.locator("svg").count(), 1, "Settings has a visible gear icon");
    await assertNoPageOverflow(page, width, "reader layout");
    assert.equal(await page.getByRole("group", { name: "Home columns" }).count(), 0, "Brief has no column switcher");
    assert.equal(await page.locator('[data-feed-id="x-discovery"]').count(), 0, "X stays off Brief at all widths");
    const briefBounds = await page.getByRole("main", { name: "Essential Brief", exact: true }).boundingBox();
    assert.ok(briefBounds.width >= Math.min(width - 64, 1200), `Brief uses the full reading area at ${width}`);
    assert.equal(await page.getByRole("main", { name: "Essential Brief", exact: true }).getByRole("button", { name: "Refresh", exact: true }).count(), 1, `exactly one visible Brief refresh at ${width}`);
    const headerBefore = await page.locator(".reader-header").boundingBox();
    const drawer = await settings(page, true);
    assert.equal(await page.getByRole("dialog").count(), 1, "one Settings click opens one dialog");
    assert.deepEqual(await page.locator(".reader-header").boundingBox(), headerBefore, `Settings does not shift the header at ${width}`);
    const drawerBounds = await drawer.boundingBox();
    assert.ok(drawerBounds.x >= 0 && drawerBounds.x + drawerBounds.width <= width + 1, `Settings fits the viewport at ${width}`);
    assert.ok(drawerBounds.height > drawerBounds.width, `Settings stays a vertical panel at ${width}`);
    assert.ok(await drawer.evaluate((element) => element.scrollWidth <= element.clientWidth), `Settings has no horizontal overflow at ${width}`);
    await touchTarget(drawer.getByRole("button", { name: "Close settings", exact: true }), `Close settings at ${width}`);
    if (width === 390 || width === 1440) await page.screenshot({ path: join(tmpdir(), `gcdsignal-settings-${width === 390 ? "mobile" : "desktop"}-qa.png`) });
    await settings(page, false);
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Settings", "closing Settings returns focus to its gear");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: join(tmpdir(), "gcdsignal-mobile-qa.png") });
  const firstHeadlineY = (await page.locator("main article h2").first().boundingBox()).y;
  assert.ok(firstHeadlineY > 0 && firstHeadlineY < 300, `first mobile headline is above the 300px mark (actual ${firstHeadlineY})`);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: join(tmpdir(), "gcdsignal-desktop-qa.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, innerHeight + 100));
  assert.ok(await page.evaluate(() => window.scrollY > innerHeight), "Brief scrolls with the document");
  assert.equal((await dbRecords(page)).filter((record) => record.readAt).length, 0, "scrolling never marks stories read");
  await page.getByRole("button", { name: "Back to top", exact: true }).click();
  await page.waitForFunction(() => window.scrollY === 0);
  const first = page.locator("main article").first();
  assert.equal(await first.locator("details[data-story-details]").getAttribute("open"), null, "Brief story Details start collapsed");
  assert.equal(await first.locator(".story-details-body").isVisible(), false, "collapsed Brief stories keep secondary actions out of the reading flow");
  await openStoryDetails(first);
  await first.getByRole("button", { name: "Save story", exact: true }).click();
  await first.getByRole("button", { name: "Remove from saved", exact: true }).waitFor();
  await first.getByRole("button", { name: "Mark read", exact: true }).click();
  await first.getByRole("button", { name: "Mark unread", exact: true }).waitFor();
  await first.getByRole("button", { name: "Sources & discussion", exact: true }).click();
  await page.getByRole("dialog").waitFor();
  await page.getByRole("button", { name: "Close story", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await page.getByRole("button", { name: "9 unread", exact: true }).click();
  assert.equal(await page.locator("main article").count(), 9, "the unread filter hides the story just marked read");
  assert.equal(await page.locator('main article a[href="https://rss.example/news/0/0"]').count(), 0);
  await page.getByRole("button", { name: "All stories", exact: true }).click();
  await page.locator("main article").nth(9).waitFor();
  await openStoryDetails(first);
  await first.getByRole("button", { name: "Mark unread", exact: true }).waitFor();
  const drawer = await settings(page, true);
  assert.equal(await drawer.getByRole("button", { name: "Broad", exact: true }).getAttribute("aria-pressed"), "true");
  assert.equal(await drawer.getByRole("checkbox", { name: "Show Bluesky", exact: true }).isChecked(), false, "Bluesky starts disabled");
  assert.equal(await drawer.getByRole("checkbox", { name: "Show AI on X", exact: true }).isChecked(), true, "X starts enabled as a column");
  for (const name of ["Small", "Medium", "Large", "Largest", "Comfortable", "Compact", "Broad", "Builder"]) {
    await touchTarget(drawer.getByRole("button", { name, exact: true }), name);
  }
  for (const name of ["Auto-refresh", "Deck sorting"]) {
    const control = drawer.getByRole("combobox", { name, exact: true });
    assert.equal(await control.evaluate((element) => element.tagName), "SELECT", `${name} uses an accessible native select`);
    await touchTarget(control, name);
  }
  await touchTarget(drawer.getByRole("checkbox", { name: "Show Bluesky", exact: true }).locator(".."), "Bluesky source label");
  await drawer.getByRole("button", { name: "Large", exact: true }).click();
  assert.equal(await page.locator("html").getAttribute("data-text"), "lg", "text size applies immediately");
  await drawer.getByRole("button", { name: "Medium", exact: true }).click();
  const longTerm = "A".repeat(80);
  await drawer.getByRole("textbox", { name: "Follow a company or product", exact: true }).fill(longTerm);
  await drawer.getByRole("button", { name: "Follow", exact: true }).click();
  assert.ok(await drawer.locator(".feed-scroll").evaluate((element) => element.scrollWidth <= element.clientWidth), "long followed terms wrap inside Settings");
  await drawer.getByRole("button", { name: "Unfollow " + longTerm, exact: true }).click();
  await drawer.getByRole("combobox", { name: "Auto-refresh", exact: true }).selectOption("0");
  await drawer.getByRole("combobox", { name: "Deck sorting", exact: true }).selectOption("new");
  await drawer.getByRole("button", { name: "Close settings", exact: true }).focus();
  await page.keyboard.press("Shift+Tab");
  assert.ok(await page.evaluate(() => !!document.activeElement.closest("dialog")), "settings wraps keyboard focus");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Settings");
  const reopened = await settings(page, true);
  await reopened.getByRole("button", { name: "Compact", exact: true }).click();
  await lead.waitFor({ state: "detached" });
  await reopened.getByRole("button", { name: "Comfortable", exact: true }).click();
  await lead.waitFor();
  assert.equal(await reopened.getByRole("combobox", { name: "Auto-refresh", exact: true }).inputValue(), "0");
  assert.equal(await reopened.getByRole("combobox", { name: "Deck sorting", exact: true }).inputValue(), "new");
  await settings(page, false);

  await page.getByRole("button", { name: "Expand to the last 72 hours", exact: true }).click();
  await page.locator("main .reader-eyebrow").filter({ hasText: "72h" }).waitFor();
  await page.getByRole("navigation", { name: "AI category" }).getByRole("link", { name: "Research", exact: true }).click();
  await page.locator("main article").first().filter({ hasText: "AI research evaluation" }).waitFor();
  assert.ok(requests.some((request) => request.includes("category=research") && request.includes("window=72")));
  await page.getByRole("navigation", { name: "AI category" }).getByRole("link", { name: "All AI", exact: true }).click();
  await page.getByRole("button", { name: "Return to the last 24 hours", exact: true }).click();
  await page.locator("main .reader-eyebrow").filter({ hasText: "24h" }).waitFor();

  // Phones reach search through Library; the header field is desktop-only.
  await mainNav(page, "Library");
  await page.getByRole("searchbox", { name: "Search your collection", exact: true }).first().fill("budget-0-0");
  const library = page.getByRole("region", { name: "Research library", exact: true });
  await library.getByRole("heading", { name: "Your research library", exact: true }).waitFor();
  await library.getByText("Backups", { exact: true }).click();
  await library.getByRole("button", { name: "Export backup" }).waitFor();
  await library.getByText("Backups", { exact: true }).click();
  await library.getByText("More filters", { exact: true }).click();
  await library.getByRole("combobox", { name: "Source", exact: true }).selectOption("rss");
  await library.getByText("More filters · AI News", { exact: true }).click();
  await library.getByLabel("Saved", { exact: true }).check();
  const savedArticle = library.locator("article").first();
  await savedArticle.getByRole("button", { name: "Unsave", exact: true }).waitFor();
  const libraryType = await savedArticle.locator("h2").evaluate((heading) => {
    const style = getComputedStyle(heading);
    return [style.fontFamily === getComputedStyle(document.body).fontFamily, style.fontWeight, style.fontSize];
  });
  assert.deepEqual(libraryType, [true, "600", "18px"], "Library retains the original sans-serif headline at Medium");
  await savedArticle.locator("summary").click();
  await savedArticle.getByLabel("Collection", { exact: true }).fill("Work AI");
  await savedArticle.getByLabel("Personal note", { exact: true }).fill("Review this budget for the planning meeting");
  // A remote saved-field update must not remount the editor and erase a draft.
  await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open("gcdsignal:library", 1); open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const transaction = open.result.transaction("records", "readwrite"), store = transaction.objectStore("records"), read = store.getAll();
      read.onsuccess = () => { const record = read.result.find((entry) => entry.savedAt && entry.item.title.includes("budget-0-0")); store.put({ ...record, collection: "Remote shelf" }); };
      transaction.oncomplete = () => { const channel = new BroadcastChannel("gcdsignal:library"); channel.postMessage("changed"); channel.close(); open.result.close(); resolve(); };
      transaction.onerror = () => reject(transaction.error);
    };
  }));
  await savedArticle.getByText("Collection: Remote shelf", { exact: true }).waitFor();
  assert.equal(await savedArticle.getByLabel("Personal note", { exact: true }).inputValue(), "Review this budget for the planning meeting", "remote updates preserve a local unsaved note");
  assert.equal(await savedArticle.getByLabel("Collection", { exact: true }).inputValue(), "Work AI", "remote updates preserve a local unsaved collection");
  await savedArticle.getByRole("button", { name: "Save note & collection", exact: true }).click();
  await savedArticle.getByText("Collection: Work AI · Has note", { exact: true }).waitFor();
  await page.waitForFunction(() => new Promise((resolve) => {
    const open = indexedDB.open("gcdsignal:library", 1); open.onsuccess = () => { const read = open.result.transaction("records").objectStore("records").getAll(); read.onsuccess = () => { resolve(read.result.some((record) => record.note === "Review this budget for the planning meeting" && record.savedAt && record.readAt)); open.result.close(); }; };
  }));
  await page.reload();
  await page.getByRole("heading", { name: "Your research library", exact: true }).waitFor();
  await page.getByRole("searchbox", { name: "Search your collection", exact: true }).first().fill("planning meeting");
  await page.getByRole("region", { name: "Research library", exact: true }).getByText("Collection: Work AI · Has note", { exact: true }).waitFor();
  assert.equal(await page.getByRole("region", { name: "Research library", exact: true }).locator("article").count(), 1, "personal notes are searchable after reload");

  await page.setViewportSize({ width: 1440, height: 844 });
  await mainNav(page, "Deck");
  await page.locator('[data-feed-id="x-discovery"]').waitFor();
  const deckIds = await page.locator(".deck-scroll [data-feed-id]").evaluateAll((elements) => elements.map((element) => element.dataset.feedId));
  assert.equal(deckIds.indexOf("x-discovery"), deckIds.indexOf("rss") + 1, "the default Deck puts X beside RSS");
  await page.getByRole("heading", { name: "AI model release from public coverage", exact: true }).waitFor();
  assert.ok(requests.some((request) => new URL(request).pathname === "/api/feeds/x-discovery"), "Deck loads X discoveries");
  assert.deepEqual((await assertDeckFlow(page, 1440)).slice(0, 2).map(({ id }) => id), ["rss", "x-discovery"], "the first two visible feeds are AI News and X");
  await page.mouse.move(0, 0);
  const comfortableStyle = await matchingXColumn(page);
  await page.screenshot({ path: join(tmpdir(), "gcdsignal-x-deck-comfortable-light.png") });
  const originalDark = await page.locator("html").evaluate((element) => element.classList.contains("dark"));
  const styleSettings = await settings(page, true);
  await styleSettings.getByRole("button", { name: originalDark ? "Switch to light mode" : "Switch to dark mode", exact: true }).click();
  await styleSettings.getByRole("button", { name: "Compact", exact: true }).click();
  await settings(page, false);
  const compactStyle = await matchingXColumn(page, { compact: true, label: "opposite theme / compact" });
  assert.ok(compactStyle.padding < comfortableStyle.padding, "compact X rows reduce vertical padding");
  assert.notEqual(compactStyle.color, comfortableStyle.color, "X headlines follow light/dark theme changes");
  await page.screenshot({ path: join(tmpdir(), "gcdsignal-x-deck-compact-dark.png") });
  let previousSize = 0;
  for (const textSize of ["Small", "Medium", "Large", "Largest"]) {
    const textSettings = await settings(page, true);
    await textSettings.getByRole("button", { name: textSize, exact: true }).click();
    await settings(page, false);
    const style = await matchingXColumn(page, { compact: true, label: `${textSize} text / compact` });
    assert.ok(style.fontSize > previousSize, `${textSize}: X headline size increases with the shared preference`);
    previousSize = style.fontSize;
  }
  assert.equal(await page.locator("html").getAttribute("data-text"), "xl", "Largest selects the XL text scale before zoom checks");
  await selectSource(page, "Hacker News");
  const longHeader = page.locator('[data-feed-id="hackernews"]');
  const longHeading = longHeader.locator(".col-header h2");
  await longHeading.waitFor();
  assert.equal(await longHeading.getAttribute("title"), "Hacker News", "a longer truncated column heading retains its full tooltip");
  for (const percent of [125, 150, 200]) await assertColumnHeadersAtZoomReflow(page, percent);
  await page.setViewportSize({ width: 1440, height: 844 });
  await selectSource(page, "AI News");
  await page.screenshot({ path: join(tmpdir(), "gcdsignal-x-matched-columns-qa.png") });
  const restoreStyle = await settings(page, true);
  await restoreStyle.getByRole("button", { name: "Medium", exact: true }).click();
  await restoreStyle.getByRole("button", { name: "Comfortable", exact: true }).click();
  await restoreStyle.getByRole("button", { name: originalDark ? "Switch to dark mode" : "Switch to light mode", exact: true }).click();
  await settings(page, false);
  await page.setViewportSize({ width: 1440, height: 1024 });
  const feeds = await assertDeckFlow(page, 1440);
  assert.ok(feeds[0].extraHeight > 0 && feeds[2].extraHeight > 0, "two long feeds overflow independently");
  assert.equal(feeds[1].extraHeight, 0, "the single X discovery fits without a scrollbar");
  await wheelFeed(page, "rss", 250);
  await wheelFeed(page, "youtube", 170);
  await wheelFeed(page, "x-discovery", 300, false);
  await wheelFeed(page, "rss", 10000);
  await wheelFeed(page, "rss", 200, false);
  await wheelFeed(page, "rss", -10000);
  await wheelFeed(page, "rss", -200, false);
  await wheelFeed(page, "youtube", -10000);
  await page.setViewportSize({ width: 844, height: 390 });
  await assertDeckFlow(page, 844);
  await wheelFeed(page, "rss", 150);
  await wheelFeed(page, "rss", -10000);
  for (const width of [320, 390, 743, 744, 1024, 1099, 1100, 1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal((await assertDeckFlow(page, width))[0].id, "rss", `selected source stays first at ${width}`);
  }
  const mobilePosition = await wheelFeed(page, "rss", 160);
  await page.getByRole("button", { name: "Next source", exact: true }).click();
  await page.locator('[data-feed-id="x-discovery"] article').first().waitFor();
  await page.getByRole("button", { name: "Previous source", exact: true }).click();
  const rssArticles = page.locator('[data-feed-id="rss"] article');
  await rssArticles.first().waitFor();
  const rssColumn = page.locator('[data-feed-id="rss"]');
  assert.equal(await rssColumn.evaluate((column) => column.scrollTop), mobilePosition, "switching back restores this source’s position");
  assert.equal(await rssArticles.count(), 8, "Deck initially shows a manageable batch of stories");
  await page.getByRole("button", { name: "Show more AI News", exact: true }).click();
  await rssArticles.nth(8).waitFor();
  assert.ok(await rssColumn.evaluate((column) => column.scrollTop > 200), "Show more keeps the reading position inside AI News");
  await assertDeckViewport(page);
  await wheelFeed(page, "rss", -10000);
  const rssFocus = page.getByRole("button", { name: "Focus AI News", exact: true });
  await rssFocus.click();
  const deckExitFocus = page.getByRole("button", { name: "Exit focus", exact: true });
  await deckExitFocus.waitFor();
  await page.locator(".reader-header").waitFor({ state: "hidden" });
  await page.getByRole("contentinfo", { name: "Deck status", exact: true }).waitFor({ state: "hidden" });
  assert.equal(await deckExitFocus.count(), 1, "Deck focus exposes one Exit focus control");
  assert.equal(await deckExitFocus.evaluate((element) => element === document.activeElement), true, "Deck focus moves keyboard focus to its exit control");
  assert.equal(await page.locator("[data-feed-id]:visible").count(), 1);
  await wheelFeed(page, "rss", 260);
  await page.keyboard.press("Escape");
  await rssFocus.waitFor();
  await page.locator(".reader-header").waitFor({ state: "visible" });
  await page.getByRole("contentinfo", { name: "Deck status", exact: true }).waitFor({ state: "visible" });
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Focus AI News");
  assert.equal(await rssFocus.evaluate((element) => element === document.activeElement), true, "Escape restores focus to the Deck entry control");
  await assertDeckViewport(page);
  await selectSource(page, "AI on X");
  const xFocus = page.getByRole("button", { name: "Focus AI on X", exact: true });
  await xFocus.click();
  assert.deepEqual(await page.locator("[data-feed-id]:visible").evaluateAll((elements) => elements.map((element) => element.dataset.feedId)), ["x-discovery"], "Deck focus isolates the X column");
  await page.getByRole("region", { name: "AI on X column", exact: true }).getByRole("heading", { name: "AI model release from public coverage", exact: true }).waitFor();
  await page.getByRole("button", { name: "Exit focus", exact: true }).click();
  await xFocus.waitFor();
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Focus AI on X");
  assert.equal(await xFocus.evaluate((element) => element === document.activeElement), true, "Exit focus restores focus to the selected column entry");
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog", { name: "Command palette", exact: true }).waitFor();
  await page.getByRole("textbox", { name: "Command", exact: true }).fill("text size");
  await page.keyboard.press("Tab");
  assert.ok(await page.evaluate(() => !!document.activeElement.closest("dialog")));
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await xFocus.click();
  await page.keyboard.press("Control+k");
  const hideFocused = page.getByRole("dialog", { name: "Command palette", exact: true });
  await hideFocused.getByRole("textbox", { name: "Command", exact: true }).fill("hide ai on x");
  await hideFocused.getByRole("textbox", { name: "Command", exact: true }).press("Enter");
  await page.locator('[data-feed-id="x-discovery"]').waitFor({ state: "detached" });
  await page.locator(".reader-header").waitFor();
  assert.equal(await page.locator('[data-focus-mode="true"]').count(), 0, "hiding a focused source exits Focus");
  const xPanel = page.getByRole("region", { name: "AI on X column", exact: true });
  await mainNav(page, "Brief");
  await page.reload();
  await page.getByRole("heading", { name: "Today in AI", exact: true }).waitFor();
  assert.equal(await xPanel.count(), 0, "Brief remains free of X after reload");
  const showX = await settings(page, true);
  assert.equal(await showX.getByRole("checkbox", { name: "Show AI on X", exact: true }).isChecked(), false);
  await showX.getByRole("checkbox", { name: "Show AI on X", exact: true }).check();
  await settings(page, false);
  assert.equal(await xPanel.count(), 0, "enabling X does not add a rail to Brief");
  await mainNav(page, "Deck");
  await selectSource(page, "AI on X");
  assert.equal(await page.locator('[data-focus-mode="true"]').count(), 0, "re-enabling a hidden focused source leaves Focus off");
  await xPanel.getByRole("region", { name: "X discoveries", exact: true }).waitFor();
  assert.equal(await page.getByRole("dialog").count(), 0, "X is inline, not a separate page or dialog");
  assert.equal(await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Deck", exact: true }).getAttribute("aria-current"), "page");
  assert.equal(await xPanel.getByRole("button", { name: "Saved sources", exact: true }).getAttribute("aria-pressed"), "false", "the X column starts with automatic discovery");
  await xPanel.getByRole("button", { name: "Saved sources", exact: true }).click();
  await xPanel.getByRole("heading", { name: "Build your X reading space", exact: true }).waitFor();
  await xPanel.getByRole("button", { name: "Add your first source", exact: true }).click();
  assert.equal(await page.evaluate(() => document.activeElement.id), "x-link-input", "X onboarding focuses the source field");
  await xPanel.getByRole("textbox", { name: "Add an account or link", exact: true }).fill("https://x.com/i/lists/123456789");
  await xPanel.getByRole("button", { name: "Save source", exact: true }).click();
  await xPanel.getByRole("button", { name: "Load embed", exact: true }).waitFor();
  assert.equal(await xPanel.getByRole("link", { name: "Open on X ↗", exact: true }).getAttribute("href"), "https://x.com/i/lists/123456789", "Open on X is available before consent");
  assert.equal(external.filter((url) => /(?:twitter|x)\.com/.test(url)).length, 0, "X stays unrequested until explicit consent");
  for (const width of [320, 360, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await assertDeckFlow(page, width);
    await touchTarget(xPanel.getByRole("button", { name: "Load embed", exact: true }), `X consent at ${width}`);
    if (width === 390 || width === 1440) {
      await page.locator('[data-feed-id="x-discovery"]').evaluate((column) => { column.scrollTop = 0; });
      await page.screenshot({ path: join(tmpdir(), `gcdsignal-x-${width === 390 ? "mobile" : "desktop"}-qa.png`) });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await xPanel.getByRole("button", { name: "Load embed", exact: true }).click();
  await xPanel.getByText("X could not display this source", { exact: true }).waitFor();
  assert.ok(external.some((url) => url === "https://platform.twitter.com/widgets.js"));
  assert.equal(await xPanel.getByRole("link", { name: "Open on X ↗", exact: true }).getAttribute("href"), "https://x.com/i/lists/123456789");
  const attempts = external.filter((url) => url === "https://platform.twitter.com/widgets.js").length;
  await xPanel.getByRole("button", { name: "Retry embed", exact: true }).click();
  await xPanel.getByText("X could not display this source", { exact: true }).waitFor();
  assert.equal(external.filter((url) => url === "https://platform.twitter.com/widgets.js").length, attempts + 1, "a blocked widget can be retried");
  await xPanel.getByRole("textbox", { name: "Add an account or link", exact: true }).fill("@OpenAI");
  await xPanel.getByRole("button", { name: "Save source", exact: true }).click();
  await xPanel.getByRole("button", { name: "Load embed", exact: true }).waitFor();
  assert.equal(await xPanel.getByRole("link", { name: "Open on X ↗", exact: true }).getAttribute("href"), "https://x.com/OpenAI", "X accepts a simple account handle");
  assert.equal(external.filter((url) => url === "https://platform.twitter.com/widgets.js").length, attempts + 1, "choosing another account requires fresh consent");
  await page.reload();
  await selectSource(page, "AI on X");
  await xPanel.getByRole("button", { name: "Saved sources", exact: true }).click();
  await xPanel.getByRole("button", { name: "Load embed", exact: true }).waitFor();
  assert.equal(await xPanel.getByRole("link", { name: "Open on X ↗", exact: true }).getAttribute("href"), "https://x.com/i/lists/123456789", "saved X sources survive reload");
  assert.equal(external.filter((url) => url === "https://platform.twitter.com/widgets.js").length, attempts + 1, "restoring an X source does not load it automatically");
  assert.ok(!requests.some((request) => new URL(request).pathname === "/api/feeds/bluesky"), "default Brief, Deck and Library do not request Bluesky");
  const sourceSettings = await settings(page, true);
  await sourceSettings.getByRole("checkbox", { name: "Show Bluesky", exact: true }).check();
  await settings(page, false);
  const picker = page.getByRole("combobox", { name: "Choose source", exact: true });
  await picker.selectOption("bluesky");
  await page.locator('[data-feed-id="bluesky"]').waitFor();
  assert.equal((await assertDeckFlow(page, 390))[0].id, "bluesky", "the compact picker reaches an additional source");
  await page.setViewportSize({ width: 1440, height: 900 });
  assert.equal((await assertDeckFlow(page, 1440))[0].id, "bluesky", "the extra source stays selected on desktop");
  await picker.selectOption("rss");
  await page.getByRole("group", { name: "Deck sources" }).getByRole("button", { name: "AI News", pressed: true }).waitFor();
  await context.close();

  for (const version of [6, 7]) {
    const migration = await setup({ v: version, view: version === 6 ? "foryou" : "brief", contentMode: "builder", hidden, refreshMs: 0, followedTopics: ["research"], density: "compact", textScale: "lg" });
    await migration.page.goto(appUrl);
    await migration.page.getByRole("heading", { name: "Today in AI", exact: true }).waitFor();
    const migratedSettings = await settings(migration.page, true);
    assert.equal(await migratedSettings.getByRole("button", { name: version === 6 ? "Broad" : "Builder", exact: true }).getAttribute("aria-pressed"), "true", `v${version} content-mode migration`);
    assert.equal(await migratedSettings.getByRole("checkbox", { name: "Show Bluesky", exact: true }).isChecked(), false, `v${version} disables Bluesky`);
    assert.equal(await migration.page.locator("html").getAttribute("data-text"), "lg", "migration preserves display preference");
    await settings(migration.page, false);
    if (version === 6) {
      await migration.page.locator("main article").nth(9).waitFor();
      assert.equal(await migration.page.locator("main .story-art").count(), 0, "compact Brief skips artwork");
    }
    else await migration.page.getByText("Builder filter is on.", { exact: false }).waitFor();
    await migration.context.close();
  }

  const held = await setup({ v: 7, view: "brief", contentMode: "broad", hidden, refreshMs: 300000 });
  await held.page.clock.install();
  await held.page.goto(appUrl);
  await held.page.locator("main article").nth(9).waitFor();
  await held.page.getByText("Partial coverage", { exact: true }).waitFor();
  await held.page.evaluate(() => window.scrollTo(0, 600));
  const before = await held.page.locator("main article").first().getAttribute("data-item-key");
  generation++;
  await held.page.clock.fastForward(301000);
  const pending = held.page.getByRole("button", { name: "New coverage available · Update brief", exact: true });
  await pending.waitFor();
  assert.equal(await held.page.locator("main article").first().getAttribute("data-item-key"), before, "polling does not replace a scrolled reading list");
  assert.ok(await held.page.evaluate(() => window.scrollY > 400), "reading position survives refresh");
  await pending.click();
  await held.page.clock.runFor(100);
  assert.notEqual(await held.page.locator("main article").first().getAttribute("data-item-key"), before, "new coverage applies only when requested");
  assert.equal(await held.page.evaluate(() => window.scrollY), 0);
  await held.context.close();

  const legacy = await setup({ v: 10, view: "deck", hidden, refreshMs: 0,
    order: ["reddit", "custom:r1", "rss", "x-discovery"],
    custom: [{ id: "custom:r1", source: "reddit", label: "Old community", params: { sub: "OpenAI" } }] });
  await legacy.page.goto(appUrl + "/deck?cat=trending");
  await legacy.page.locator('[data-feed-id="rss"] article').first().waitFor();
  assert.equal(await legacy.page.locator("[data-feed-id]").first().getAttribute("data-feed-id"), "rss");
  assert.equal(await legacy.page.locator('[data-feed-id="reddit"], [data-feed-id="custom:r1"]').count(), 0);
  for (const name of ["AI on X", "AI News"]) await selectSource(legacy.page, name);
  const legacySettings = await settings(legacy.page, true);
  assert.equal(await legacySettings.getByRole("checkbox", { name: /Reddit|Old community/ }).count(), 0);
  await legacySettings.getByRole("button", { name: "Add feed", exact: true }).click();
  const type = legacy.page.getByRole("dialog", { name: "Add feed" }).locator("select");
  assert.equal(await type.inputValue(), "rss");
  assert.equal(await type.locator('option[value="reddit"]').count(), 0);
  assert.ok(!requests.some((request) => new URL(request).pathname === "/api/feeds/reddit"), "no retired feed requests");
  await legacy.context.close();

  // Views and categories are URL-addressable: bare visits honor stored prefs, links update the URL, back/forward replay exactly what each entry showed.
  const base = appUrl.replace(/\/$/, "");
  const routed = await setup({ v: 10, view: "deck", category: "security", hidden, refreshMs: 0 });
  await routed.page.goto(appUrl);
  await routed.page.locator('[data-feed-id="rss"] article').first().waitFor();
  assert.equal(new URL(routed.page.url()).pathname, "/deck", "a bare visit sends an existing reader to their stored view");
  const routedNav = routed.page.getByRole("navigation", { name: "Main navigation" });
  const routedTabs = routed.page.getByRole("navigation", { name: "AI category" });
  assert.equal(await routedNav.getByRole("link", { name: "Deck", exact: true }).getAttribute("aria-current"), "page");
  assert.equal(await routedTabs.getByRole("link", { name: "Security", exact: true }).getAttribute("aria-current"), "page", "a bare visit honors the stored category");
  assert.equal(await routedNav.getByRole("link", { name: "Brief", exact: true }).getAttribute("href"), "/?cat=security", "view links carry the current category");
  await routedTabs.getByRole("link", { name: "Research", exact: true }).click();
  await routed.page.waitForURL((url) => url.pathname === "/deck" && url.searchParams.get("cat") === "research");
  await routed.page.locator('[data-feed-id="rss"] article').first().filter({ hasText: "AI research evaluation" }).waitFor();
  assert.equal(await routed.page.evaluate(() => JSON.parse(localStorage.getItem("gcdsignal:prefs")).category), "research", "a category choice is stored on click");
  await routedNav.getByRole("link", { name: "Brief", exact: true }).click();
  await routed.page.waitForURL((url) => url.pathname === "/" && url.searchParams.get("cat") === "research");
  await routed.page.getByRole("heading", { name: "Today in AI", exact: true }).waitFor();
  assert.equal(await routed.page.title(), "gcd signal — your essential AI brief");
  await routed.page.goBack();
  await routed.page.waitForURL((url) => url.pathname === "/deck" && url.searchParams.get("cat") === "research");
  await routed.page.locator('[data-feed-id="rss"] article').first().waitFor();
  assert.equal(await routedNav.getByRole("link", { name: "Deck", exact: true }).getAttribute("aria-current"), "page", "back returns to the Deck");
  assert.equal(await routed.page.title(), "Deck · gcd signal");
  await routed.page.goBack();
  await routed.page.waitForURL((url) => url.pathname === "/deck" && !url.searchParams.has("cat"));
  assert.equal(await routedTabs.getByRole("link", { name: "Security", exact: true }).getAttribute("aria-current"), "page", "back to the landing entry shows the category it showed then, not the latest stored one");
  await routed.page.goForward();
  await routed.page.waitForURL((url) => url.searchParams.get("cat") === "research");
  assert.equal(await routedTabs.getByRole("link", { name: "Research", exact: true }).getAttribute("aria-current"), "page", "forward replays the entry");
  await routed.page.goto(`${base}/library`);
  await routed.page.getByRole("region", { name: "Research library", exact: true }).waitFor();
  assert.equal(await routedNav.getByRole("link", { name: "Library", exact: true }).getAttribute("aria-current"), "page", "/library deep-links to the Library");
  assert.equal(await routedTabs.count(), 0, "the Library has no category row");
  await routed.page.goto(`${base}/?cat=research`);
  await routed.page.getByRole("heading", { name: "Today in AI", exact: true }).waitFor();
  assert.equal(new URL(routed.page.url()).pathname, "/", "an explicit ?cat deep link stays on the Brief even though Library was stored last");
  assert.equal(await routedTabs.getByRole("link", { name: "Research", exact: true }).getAttribute("aria-current"), "page");
  await routed.page.locator("main article").first().filter({ hasText: "AI research evaluation" }).waitFor();
  await routed.page.goto(`${base}/?cat=nope`);
  await routed.page.getByRole("heading", { name: "Today in AI", exact: true }).waitFor();
  assert.equal(await routedTabs.getByRole("link", { name: "Research", exact: true }).getAttribute("aria-current"), "page", "an unknown ?cat falls back to the stored category");
  await routed.context.close();
  assert.deepEqual(errors, [], "no client runtime errors");
  console.log("PASS: Full-width Brief/Broad defaults, opt-in Bluesky, retired source removal, preference migrations, collapsed story Details, coverage, window/category requests, explicit read/save, library search/notes/reload, 320–1440px layouts, responsive Deck source switching, isolated column wheel scrolling, sticky headings and progressive loading, matching X/RSS column and row styles, light/dark themes, all text scales plus 125–200% browser-zoom-equivalent layout reflow, X hide/show/reload, one-click Settings gear/drawer, touch targets, settings controls/focus, home/deck focus exit and restoration, X consent/retry/fallback/reload, held refresh, URL routes for views and categories with back/forward.");
  console.log("Screenshots: " + join(tmpdir(), "gcdsignal-mobile-qa.png") + " and " + join(tmpdir(), "gcdsignal-desktop-qa.png"));
  console.log("Settings and X screenshots: " + ["settings-mobile", "settings-desktop", "x-mobile", "x-desktop"].map((name) => join(tmpdir(), `gcdsignal-${name}-qa.png`)).join(", "));
} finally { await browser.close(); }
