"use client";

import Link from "next/link";
import { isPlainClick, viewHref } from "@/lib/routes";
import type { CategoryId, ViewMode } from "@/lib/types";
import CategoryTabs from "./CategoryTabs";
import { BookmarkIcon, GearIcon, SearchIcon } from "./icons";

const DESTINATIONS: Array<{ view: ViewMode; label: string }> = [
  { view: "brief", label: "Brief" },
  { view: "deck", label: "Deck" },
  { view: "library", label: "Library" },
];

export default function Header({
  category, view, onChoose, queryInput, onQueryInputChange,
  onOpenSettings, settingsOpen, onOpenQueue, queueOpen, queueCount,
}: {
  category: CategoryId; view: ViewMode;
  /** A view or category link was clicked; the link itself changes the URL. */
  onChoose: (view: ViewMode, category: CategoryId) => void;
  queryInput: string; onQueryInputChange: (query: string) => void;
  onOpenSettings: () => void; settingsOpen: boolean;
  onOpenQueue: () => void; queueOpen: boolean; queueCount: number;
}) {
  return <header className="reader-header relative z-30 w-full min-w-0 max-w-full shrink-0 overflow-hidden border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111214]">
    <div className="masthead mx-auto flex max-w-[1400px] items-center gap-x-1 px-2 py-1 sm:gap-x-4 sm:px-6 sm:py-2">
      <Link href={viewHref("brief", category)} prefetch={false} scroll={false} className="wordmark inline-flex min-h-11 min-w-11 shrink-0 items-center" aria-label="Signal home"
        onClick={(e) => { if (!isPlainClick(e)) return; onQueryInputChange(""); onChoose("brief", category); }}
        onNavigate={(e) => { if (view === "brief") e.preventDefault(); }}>
        <svg className="signal-mark" aria-hidden viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="3.3" strokeLinecap="round"><path d="M4 14v5m6-10v14m6-18v22m6-16v10m6-7v4" /></svg>
        <span className="hidden sm:inline">gcd</span><span className="wordmark-accent">signal</span>
      </Link>
      <nav aria-label="Main navigation" className="flex items-center gap-0.5 max-[359px]:gap-0">
        {DESTINATIONS.map((destination) => <Link key={destination.view} href={viewHref(destination.view, category)} prefetch={false} scroll={false} className="reader-nav" aria-current={view === destination.view ? "page" : undefined}
          onClick={(e) => { if (!isPlainClick(e)) return; onQueryInputChange(""); onChoose(destination.view, category); }}
          onNavigate={(e) => { if (view === destination.view) e.preventDefault(); }}>
          {destination.label}
        </Link>)}
      </nav>
      {/* On phones the Library screen carries its own search field; the header
          keeps the first row to logo, navigation and two icons. */}
      <label className="ml-auto hidden min-h-10 w-52 min-w-0 items-center gap-2 rounded-lg border border-zinc-200 px-3 focus-within:border-teal-600 md:flex lg:w-64 dark:border-zinc-700">
        <SearchIcon className="h-4 w-4 shrink-0 text-zinc-500" />
        <input type="search" placeholder="Search your collection…" aria-label="Search your collection" value={queryInput}
          onChange={(e) => onQueryInputChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Escape") onQueryInputChange(""); }}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
      </label>
      <button className="reader-icon relative ml-auto flex shrink-0 items-center justify-center text-zinc-700 md:ml-0 dark:text-zinc-200"
        aria-label={`Must read queue${queueCount ? `, ${queueCount} items` : ""}`} title="Must read queue" aria-haspopup="dialog" aria-expanded={queueOpen} onClick={onOpenQueue}>
        <BookmarkIcon className="h-5 w-5" filled={queueCount > 0} />
        {queueCount > 0 && <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-teal-700 px-1 text-center text-[10px] font-semibold leading-4 text-white dark:bg-teal-500 dark:text-zinc-950">{queueCount > 99 ? "99+" : queueCount}</span>}
      </button>
      <button className="settings-trigger flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg text-zinc-700 hover:bg-zinc-100 lg:px-2 dark:text-zinc-200 dark:hover:bg-zinc-800"
        aria-label="Settings" title="Settings" aria-haspopup="dialog" aria-expanded={settingsOpen} onClick={onOpenSettings}>
        <GearIcon className="h-5 w-5" /><span className="hidden text-sm font-medium lg:inline">Settings</span>
      </button>
    </div>
    {(view === "brief" || view === "deck") && <div className="topic-bar"><CategoryTabs view={view} category={category} onChange={(id) => onChoose(view, id)} /></div>}
  </header>;
}
