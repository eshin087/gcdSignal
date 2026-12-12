"use client";

import { useEffect, useRef, useState } from "react";
import { usePrefs } from "@/lib/use-prefs";
import Link from "next/link";
import { isPlainClick, viewHref } from "@/lib/routes";
import type { CategoryId, ViewMode } from "@/lib/types";
import CategoryTabs from "./CategoryTabs";
import ThemeToggle from "./ThemeToggle";
import { BookmarkIcon, ChevronDownIcon, GearIcon, SearchIcon } from "./icons";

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
  const [day, setDay] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { prefs, setPrefs } = usePrefs();
  useEffect(() => {
    const stamp = () => setDay(new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }));
    stamp();
    const timer = setInterval(stamp, 60_000);
    const key = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.altKey || event.ctrlKey || event.metaKey ||
        document.querySelector("dialog[open]") || (event.target as HTMLElement)?.closest?.("textarea,input,select,[contenteditable]")) return;
      const target = document.getElementById("library-search") ?? input.current;
      if (target?.getClientRects().length) {
        event.preventDefault();
        target.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => { clearInterval(timer); window.removeEventListener("keydown", key); };
  }, []);

  return <header className="reader-header" data-view={view}>
    <div className="masthead">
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
      <div className="header-actions">
        <span className="header-date">{day}</span>
        <label className="header-search" title="Search your collection (/)">
          <SearchIcon className="size-5" />
          <input ref={input} type="search" placeholder="Search your collection" aria-label="Search your collection" value={queryInput}
            onChange={(e) => onQueryInputChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") { onQueryInputChange(""); e.currentTarget.blur(); } }} />
        </label>
        <button className="reader-icon relative"
        aria-label={`Must read queue${queueCount ? `, ${queueCount} items` : ""}`} title="Must read queue" aria-haspopup="dialog" aria-expanded={queueOpen} onClick={onOpenQueue}>
        <BookmarkIcon className="h-5 w-5" filled={queueCount > 0} />
        {queueCount > 0 && <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-teal-700 px-1 text-center text-[10px] font-semibold leading-4 text-white dark:bg-teal-500 dark:text-zinc-950">{queueCount > 99 ? "99+" : queueCount}</span>}
      </button>
      <ThemeToggle />
      <button className="settings-trigger reader-icon"
        aria-label="Settings" title="Settings" aria-haspopup="dialog" aria-expanded={settingsOpen} onClick={onOpenSettings}>
        <GearIcon className="h-5 w-5" />
      </button>
      </div>
    </div>
    {view !== "library" && <div className="topic-bar">
      <CategoryTabs view={view} category={category} onChange={(id) => onChoose(view, id)} />
      <label className="mode-control">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden>
          <path d="M2 7h5m6 0h9M2 17h10m6 0h4"/><circle cx="10" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>
        </svg>
        {prefs.contentMode === "builder" ? "Builder" : "Broad"} <ChevronDownIcon />
        <select aria-label="Reading mode" value={prefs.contentMode} onChange={(e) => {
          const contentMode = e.target.value === "builder" ? "builder" : "broad";
          setPrefs((p) => ({ ...p, contentMode }));
        }}>
          <option value="broad">Broad</option>
          <option value="builder">Builder</option>
        </select>
      </label>
    </div>}
  </header>;
}
